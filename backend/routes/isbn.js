
const express = require('express');
const axios = require('axios');
const pool = require('../config/database');

const router = express.Router();

const GOOGLE_BOOKS_URL = 'https://www.googleapis.com/books/v1/volumes';
const OPEN_LIBRARY_BOOKS_URL = 'https://openlibrary.org/api/books';
const OPEN_LIBRARY_SEARCH_URL = 'https://openlibrary.org/search.json';
const CACHE_TTL_DAYS = Number(process.env.ISBN_CACHE_TTL_DAYS || 90);
const APP_NAME = process.env.OPEN_LIBRARY_APP_NAME || 'BibliotecaIPBGV';
const CONTACT_EMAIL = process.env.OPEN_LIBRARY_CONTACT_EMAIL || process.env.CONTACT_EMAIL || '';

const cleanIsbn = (isbn) => String(isbn || '').replace(/[^0-9Xx]/g, '').toUpperCase();
const extractYear = (value) => {
  if (!value) return null;
  const match = String(value).match(/\d{4}/);
  return match ? Number(match[0]) : null;
};
const uniqueStrings = (items) => [...new Set((Array.isArray(items) ? items : []).map((item) => String(item || '').trim()).filter(Boolean))];
const normalizeText = (value) => String(value || '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, ' ')
  .trim();

let isbnCacheInfoPromise = null;

async function getIsbnCacheInfo() {
  if (!isbnCacheInfoPromise) {
    isbnCacheInfoPromise = (async () => {
      try {
        const tableResult = await pool.query(
          `SELECT EXISTS (
             SELECT 1
             FROM information_schema.tables
             WHERE table_schema = 'public' AND table_name = 'isbn_cache'
           ) AS exists`
        );

        if (!tableResult.rows[0]?.exists) {
          return { exists: false, columns: new Set() };
        }

        const columnsResult = await pool.query(
          `SELECT column_name
             FROM information_schema.columns
            WHERE table_schema = 'public'
              AND table_name = 'isbn_cache'`
        );

        return {
          exists: true,
          columns: new Set(columnsResult.rows.map((row) => row.column_name))
        };
      } catch (_) {
        return { exists: false, columns: new Set() };
      }
    })();
  }

  return isbnCacheInfoPromise;
}

function hasColumn(cacheInfo, column) {
  return Boolean(cacheInfo?.exists && cacheInfo.columns && cacheInfo.columns.has(column));
}

const getOpenLibraryHeaders = () => {
  const userAgent = CONTACT_EMAIL ? `${APP_NAME} (${CONTACT_EMAIL})` : APP_NAME;
  const headers = { 'User-Agent': userAgent };
  if (CONTACT_EMAIL) headers.From = CONTACT_EMAIL;
  return headers;
};

const scoreMetadata = (meta) => {
  if (!meta) return 0;
  let score = 0;
  if (meta.titulo) score += 4;
  if (meta.subtitulo) score += 1;
  if ((meta.autores || []).length > 0) score += 3;
  if (meta.editora) score += 2;
  if ((meta.categorias || []).length > 0) score += 2;
  if (meta.ano_publicacao) score += 1;
  if (meta.paginas) score += 1;
  if (meta.sinopse) score += 3;
  if (meta.capa_url) score += 2;
  if (meta.capa_large_url) score += 1;
  return score;
};

const isWeakMetadata = (meta) => scoreMetadata(meta) < 8;

const buildCoverFromOpenLibraryId = (coverId, size = 'L') => {
  if (!coverId) return null;
  return `https://covers.openlibrary.org/b/id/${coverId}-${size}.jpg`;
};

const sanitizeMetadata = (meta) => {
  if (!meta) return null;
  return {
    titulo: meta.titulo || null,
    subtitulo: meta.subtitulo || null,
    autores: uniqueStrings(meta.autores),
    editora: meta.editora || null,
    categorias: uniqueStrings(meta.categorias),
    ano_publicacao: meta.ano_publicacao || null,
    paginas: meta.paginas || null,
    sinopse: meta.sinopse || null,
    capa_url: meta.capa_url || null,
    capa_small_url: meta.capa_small_url || null,
    capa_medium_url: meta.capa_medium_url || null,
    capa_large_url: meta.capa_large_url || null,
    openlibrary_id: meta.openlibrary_id || null,
    google_books_id: meta.google_books_id || null,
    fonte: meta.fonte || null,
    fonte_detalhe: meta.fonte_detalhe || null,
    score: scoreMetadata(meta)
  };
};

const mapGoogleBook = (item) => {
  const volume = item?.volumeInfo;
  if (!volume) return null;

  return sanitizeMetadata({
    titulo: volume.title,
    subtitulo: volume.subtitle,
    autores: volume.authors || [],
    editora: volume.publisher || null,
    categorias: volume.categories || [],
    ano_publicacao: extractYear(volume.publishedDate),
    paginas: volume.pageCount || null,
    sinopse: volume.description || null,
    capa_url: volume.imageLinks?.thumbnail || volume.imageLinks?.smallThumbnail || null,
    capa_small_url: volume.imageLinks?.smallThumbnail || null,
    capa_medium_url: volume.imageLinks?.thumbnail || null,
    capa_large_url: volume.imageLinks?.large || volume.imageLinks?.medium || volume.imageLinks?.thumbnail || null,
    google_books_id: item.id || null,
    fonte: 'googlebooks',
    fonte_detalhe: 'googlebooks-volumes'
  });
};

async function lookupGoogleBooks(isbn) {
  const params = { q: `isbn:${isbn}`, maxResults: 3, printType: 'books', projection: 'full' };
  if (process.env.GOOGLE_BOOKS_API_KEY) params.key = process.env.GOOGLE_BOOKS_API_KEY;

  const { data } = await axios.get(GOOGLE_BOOKS_URL, { params, timeout: 12000 });
  const candidates = (data?.items || []).map(mapGoogleBook).filter(Boolean);
  if (candidates.length === 0) return null;
  return candidates.sort((a, b) => b.score - a.score)[0];
}

async function lookupOpenLibraryBooksApi(isbn) {
  const { data } = await axios.get(OPEN_LIBRARY_BOOKS_URL, {
    params: { bibkeys: `ISBN:${isbn}`, format: 'json', jscmd: 'data' },
    headers: getOpenLibraryHeaders(),
    timeout: 12000
  });

  const ol = data?.[`ISBN:${isbn}`];
  if (!ol) return null;

  return sanitizeMetadata({
    titulo: ol.title || null,
    subtitulo: ol.subtitle || null,
    autores: (ol.authors || []).map((a) => a?.name).filter(Boolean),
    editora: (ol.publishers || []).map((p) => p?.name).filter(Boolean)[0] || null,
    categorias: (ol.subjects || []).map((s) => s?.name || s).filter(Boolean).slice(0, 5),
    ano_publicacao: extractYear(ol.publish_date),
    paginas: ol.number_of_pages || null,
    sinopse: (ol.notes && (ol.notes.value || ol.notes)) || null,
    capa_url: ol.cover?.large || ol.cover?.medium || ol.cover?.small || null,
    capa_small_url: ol.cover?.small || null,
    capa_medium_url: ol.cover?.medium || null,
    capa_large_url: ol.cover?.large || null,
    openlibrary_id: ol.key || null,
    fonte: 'openlibrary',
    fonte_detalhe: 'openlibrary-books-api'
  });
}

async function lookupOpenLibrarySearchApi(isbn) {
  const { data } = await axios.get(OPEN_LIBRARY_SEARCH_URL, {
    params: {
      q: `isbn:${isbn}`,
      fields: 'key,title,subtitle,author_name,first_publish_year,publisher,number_of_pages_median,subject,cover_i',
      limit: 1
    },
    headers: getOpenLibraryHeaders(),
    timeout: 12000
  });

  const doc = data?.docs?.[0];
  if (!doc) return null;

  return sanitizeMetadata({
    titulo: doc.title || null,
    subtitulo: doc.subtitle || null,
    autores: doc.author_name || [],
    editora: Array.isArray(doc.publisher) ? doc.publisher[0] : doc.publisher || null,
    categorias: Array.isArray(doc.subject) ? doc.subject.slice(0, 5) : [],
    ano_publicacao: doc.first_publish_year || null,
    paginas: doc.number_of_pages_median || null,
    sinopse: null,
    capa_url: buildCoverFromOpenLibraryId(doc.cover_i, 'L'),
    capa_small_url: buildCoverFromOpenLibraryId(doc.cover_i, 'S'),
    capa_medium_url: buildCoverFromOpenLibraryId(doc.cover_i, 'M'),
    capa_large_url: buildCoverFromOpenLibraryId(doc.cover_i, 'L'),
    openlibrary_id: doc.key || null,
    fonte: 'openlibrary',
    fonte_detalhe: 'openlibrary-search-api'
  });
}

async function lookupOpenLibrary(isbn) {
  const byBooksApi = await lookupOpenLibraryBooksApi(isbn).catch(() => null);
  if (byBooksApi) return byBooksApi;
  return lookupOpenLibrarySearchApi(isbn).catch(() => null);
}

async function getLivroExistente(bibliotecaId, isbn) {
  const result = await pool.query(
    `SELECT
       l.id,
       l.titulo,
       l.subtitulo,
       l.isbn,
       l.exemplares,
       l.exemplares_disponiveis,
       COALESCE(aut.autores_nomes, '') AS autores_nomes,
       e.nome AS editora_nome,
       c.nome AS categoria_nome
     FROM livros l
     LEFT JOIN editoras e ON e.id = l.editora_id
     LEFT JOIN categorias c ON c.id = l.categoria_id
     LEFT JOIN (
       SELECT la.livro_id, STRING_AGG(a.nome, ', ' ORDER BY a.nome) AS autores_nomes
       FROM livro_autores la
       JOIN autores a ON a.id = la.autor_id
       GROUP BY la.livro_id
     ) aut ON aut.livro_id = l.id
     WHERE l.biblioteca_id = $1
       AND regexp_replace(COALESCE(l.isbn, ''), '[^0-9Xx]', '', 'g') = $2
     LIMIT 1`,
    [bibliotecaId, isbn]
  );

  return result.rows[0] || null;
}

async function readCache(isbn) {
  try {
    const cacheInfo = await getIsbnCacheInfo();
    if (!cacheInfo.exists) return null;

    const where = ['isbn_normalizado = $1'];
    const params = [isbn];

    if (hasColumn(cacheInfo, 'sucesso')) {
      where.push('sucesso = true');
    }

    if (hasColumn(cacheInfo, 'atualizado_em')) {
      params.push(String(CACHE_TTL_DAYS));
      where.push(`atualizado_em >= (CURRENT_TIMESTAMP - ($${params.length} || ' days')::interval)`);
    } else if (hasColumn(cacheInfo, 'created_at')) {
      params.push(String(CACHE_TTL_DAYS));
      where.push(`created_at >= (CURRENT_TIMESTAMP - ($${params.length} || ' days')::interval)`);
    } else if (hasColumn(cacheInfo, 'criado_em')) {
      params.push(String(CACHE_TTL_DAYS));
      where.push(`criado_em >= (CURRENT_TIMESTAMP - ($${params.length} || ' days')::interval)`);
    }

    const result = await pool.query(
      `SELECT *
         FROM isbn_cache
        WHERE ${where.join(' AND ')}
        LIMIT 1`,
      params
    );

    if (result.rows.length === 0) return null;

    const row = result.rows[0];
    return sanitizeMetadata({
      titulo: row.titulo,
      subtitulo: row.subtitulo,
      autores: row.autores || [],
      editora: row.editora,
      categorias: row.categorias || [],
      ano_publicacao: row.ano_publicacao,
      paginas: row.paginas,
      sinopse: row.sinopse,
      capa_url: row.capa_url,
      capa_small_url: row.capa_small_url,
      capa_medium_url: row.capa_medium_url,
      capa_large_url: row.capa_large_url,
      openlibrary_id: row.openlibrary_id,
      google_books_id: row.google_books_id,
      fonte: row.fonte,
      fonte_detalhe: row.fonte_detalhe
    });
  } catch (error) {
    if (error.code === '42P01') return null;
    throw error;
  }
}

async function writeCache(isbn, meta) {
  if (!meta) return;

  try {
    const cacheInfo = await getIsbnCacheInfo();
    if (!cacheInfo.exists) return;

    const allValues = {
      isbn_normalizado: isbn,
      fonte: meta.fonte,
      fonte_detalhe: meta.fonte_detalhe,
      titulo: meta.titulo,
      subtitulo: meta.subtitulo,
      autores: JSON.stringify(meta.autores || []),
      editora: meta.editora,
      categorias: JSON.stringify(meta.categorias || []),
      ano_publicacao: meta.ano_publicacao,
      paginas: meta.paginas,
      sinopse: meta.sinopse,
      capa_url: meta.capa_url,
      capa_small_url: meta.capa_small_url,
      capa_medium_url: meta.capa_medium_url,
      capa_large_url: meta.capa_large_url,
      google_books_id: meta.google_books_id,
      openlibrary_id: meta.openlibrary_id,
      payload: JSON.stringify(meta),
      score: meta.score || scoreMetadata(meta),
      sucesso: true
    };

    const orderedColumns = [
      'isbn_normalizado', 'fonte', 'fonte_detalhe', 'titulo', 'subtitulo', 'autores',
      'editora', 'categorias', 'ano_publicacao', 'paginas', 'sinopse',
      'capa_url', 'capa_small_url', 'capa_medium_url', 'capa_large_url',
      'google_books_id', 'openlibrary_id', 'payload', 'score', 'sucesso'
    ].filter((column) => hasColumn(cacheInfo, column));

    if (!orderedColumns.includes('isbn_normalizado')) return;

    const values = []
    const placeholders = []
    orderedColumns.forEach((column, idx) => {
      let valueExpr = `$${idx + 1}`;
      if (column === 'autores' || column === 'categorias' || column === 'payload') {
        valueExpr = `$${idx + 1}::jsonb`;
      }
      values.push(allValues[column]);
      placeholders.push(valueExpr);
    });

    const updateParts = orderedColumns
      .filter((column) => column !== 'isbn_normalizado')
      .map((column) => `${column} = EXCLUDED.${column}`);

    if (hasColumn(cacheInfo, 'atualizado_em')) {
      updateParts.push('atualizado_em = CURRENT_TIMESTAMP');
    } else if (hasColumn(cacheInfo, 'updated_at')) {
      updateParts.push('updated_at = CURRENT_TIMESTAMP');
    }

    await pool.query(
      `INSERT INTO isbn_cache (${orderedColumns.join(', ')})
       VALUES (${placeholders.join(', ')})
       ON CONFLICT (isbn_normalizado)
       DO UPDATE SET ${updateParts.join(', ')}`,
      values
    );
  } catch (error) {
    if (error.code === '42P01') return;
    throw error;
  }
}

async function buildSuggestions(bibliotecaId, metadata) {
  const autoresMeta = uniqueStrings(metadata?.autores || []);
  const categoriasMeta = uniqueStrings(metadata?.categorias || []);
  const [autoresRes, editorasRes, categoriasRes] = await Promise.all([
    pool.query('SELECT id, nome FROM autores WHERE biblioteca_id = $1 ORDER BY nome', [bibliotecaId]),
    pool.query('SELECT id, nome FROM editoras WHERE biblioteca_id = $1 ORDER BY nome', [bibliotecaId]),
    pool.query('SELECT id, nome FROM categorias WHERE biblioteca_id = $1 ORDER BY nome', [bibliotecaId])
  ]);

  const autoresDb = autoresRes.rows || [];
  const editorasDb = editorasRes.rows || [];
  const categoriasDb = categoriasRes.rows || [];

  const matchByName = (value, collection) => {
    const normalized = normalizeText(value);
    if (!normalized) return null;

    let exact = collection.find((item) => normalizeText(item.nome) === normalized);
    if (exact) return exact;

    return collection.find((item) => normalized.includes(normalizeText(item.nome)) || normalizeText(item.nome).includes(normalized)) || null;
  };

  const autores_ids = [];
  const autores_nomes_novos = [];

  for (const autor of autoresMeta) {
    const match = matchByName(autor, autoresDb);
    if (match) autores_ids.push(match.id);
    else autores_nomes_novos.push(autor);
  }

  const editoraMatch = matchByName(metadata?.editora, editorasDb);

  let categoriaMatch = null;
  let categoriaNomeNova = '';
  for (const categoria of categoriasMeta) {
    const match = matchByName(categoria, categoriasDb);
    if (match) {
      categoriaMatch = match;
      break;
    }
    if (!categoriaNomeNova) categoriaNomeNova = categoria;
  }

  return {
    autores_ids: [...new Set(autores_ids)],
    autores_nomes_novos: uniqueStrings(autores_nomes_novos),
    editora_id: editoraMatch?.id || null,
    editora_nome_nova: editoraMatch ? '' : (metadata?.editora || ''),
    categoria_id: categoriaMatch?.id || null,
    categoria_nome_nova: categoriaMatch ? '' : categoriaNomeNova
  };
}

router.get('/:isbn', async (req, res) => {
  const isbn = cleanIsbn(req.params.isbn);
  if (!isbn) return res.status(400).json({ error: 'ISBN inválido' });

  try {
    const livroExistente = await getLivroExistente(req.usuario.biblioteca_id, isbn);
    if (livroExistente) {
      return res.json({
        found_in_library: true,
        livro_existente: livroExistente,
        isbn_normalizado: isbn,
        fonte: 'local'
      });
    }

    const cached = await readCache(isbn);
    if (cached) {
      const sugestoes = await buildSuggestions(req.usuario.biblioteca_id, cached);
      return res.json({
        ...cached,
        isbn_normalizado: isbn,
        from_cache: true,
        sugestoes
      });
    }

    const googleBooks = await lookupGoogleBooks(isbn).catch((error) => {
      console.error('Erro Google Books ISBN:', error?.message || error);
      return null;
    });

    let openLibrary = null;
    if (!googleBooks || isWeakMetadata(googleBooks)) {
      openLibrary = await lookupOpenLibrary(isbn).catch((error) => {
        console.error('Erro Open Library ISBN:', error?.message || error);
        return null;
      });
    }

    const candidates = [googleBooks, openLibrary].filter(Boolean).sort((a, b) => b.score - a.score);
    const best = candidates[0] || null;

    if (!best) {
      return res.status(404).json({ error: 'ISBN não encontrado em nenhuma fonte configurada.' });
    }

    await writeCache(isbn, best);
    const sugestoes = await buildSuggestions(req.usuario.biblioteca_id, best);

    return res.json({
      ...best,
      isbn_normalizado: isbn,
      from_cache: false,
      sugestoes,
      fontes_consultadas: {
        googlebooks: !!googleBooks,
        openlibrary: !!openLibrary
      }
    });
  } catch (error) {
    console.error('Erro ao buscar ISBN:', error);
    return res.status(500).json({ error: 'Erro ao buscar ISBN', details: error.message });
  }
});

module.exports = router;


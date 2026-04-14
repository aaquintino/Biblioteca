
const express = require('express');
const pool = require('../config/database');

const router = express.Router();

const toIntOrNull = (v) => {
  if (v === undefined || v === null) return null;
  if (typeof v === 'number') return Number.isNaN(v) ? null : v;
  const s = String(v).trim();
  if (s === '') return null;
  const n = Number(s);
  return Number.isNaN(n) ? null : n;
};

const normalizeIsbn = (isbn) => String(isbn || '').replace(/[^0-9Xx]/g, '').toUpperCase() || null;

const findLivroByIsbn = async (client, bibliotecaId, isbn, excludeLivroId = null) => {
  const normalized = normalizeIsbn(isbn);
  if (!normalized) return null;

  const params = [bibliotecaId, normalized];
  let sql = `
    SELECT id, titulo, isbn
      FROM livros
     WHERE biblioteca_id = $1
       AND regexp_replace(COALESCE(isbn, ''), '[^0-9Xx]', '', 'g') = $2
  `;

  if (excludeLivroId) {
    params.push(excludeLivroId);
    sql += ' AND id <> $3';
  }

  sql += ' LIMIT 1';

  const existing = await client.query(sql, params);
  return existing.rows[0] || null;
};

const parseAutoresInput = (autores = [], autoresNomes = []) => {
  const lista = [];
  if (Array.isArray(autores)) lista.push(...autores);
  if (Array.isArray(autoresNomes)) lista.push(...autoresNomes);
  return lista;
};


const resolveEditoraId = async (client, bibliotecaId, editoraId, editoraNomeNova) => {
  const maybeId = toIntOrNull(editoraId);
  if (maybeId) return maybeId;

  const nome = String(editoraNomeNova || '').trim();
  if (!nome) return null;

  const existing = await client.query(
    `SELECT id FROM editoras WHERE biblioteca_id = $1 AND LOWER(nome) = LOWER($2) LIMIT 1`,
    [bibliotecaId, nome]
  );

  if (existing.rows.length > 0) return existing.rows[0].id;

  const inserted = await client.query(
    `INSERT INTO editoras (biblioteca_id, nome) VALUES ($1, $2) RETURNING id`,
    [bibliotecaId, nome]
  );
  return inserted.rows[0].id;
};

const resolveCategoriaId = async (client, bibliotecaId, categoriaId, categoriaNomeNova) => {
  const maybeId = toIntOrNull(categoriaId);
  if (maybeId) return maybeId;

  const nome = String(categoriaNomeNova || '').trim();
  if (!nome) return null;

  const existing = await client.query(
    `SELECT id FROM categorias WHERE biblioteca_id = $1 AND LOWER(nome) = LOWER($2) LIMIT 1`,
    [bibliotecaId, nome]
  );

  if (existing.rows.length > 0) return existing.rows[0].id;

  const inserted = await client.query(
    `INSERT INTO categorias (biblioteca_id, nome) VALUES ($1, $2) RETURNING id`,
    [bibliotecaId, nome]
  );
  return inserted.rows[0].id;
};

const resolveAutorId = async (client, bibliotecaId, autor) => {
  const maybeId = toIntOrNull(autor);
  if (maybeId) return maybeId;

  const nome = String(autor || '').trim();
  if (!nome) return null;

  const existing = await client.query(
    `SELECT id FROM autores WHERE biblioteca_id = $1 AND LOWER(nome) = LOWER($2) LIMIT 1`,
    [bibliotecaId, nome]
  );

  if (existing.rows.length > 0) return existing.rows[0].id;

  const inserted = await client.query(
    `INSERT INTO autores (biblioteca_id, nome) VALUES ($1, $2) RETURNING id`,
    [bibliotecaId, nome]
  );
  return inserted.rows[0].id;
};

const baseLivroSelect = `
  SELECT
    l.*,
    e.nome AS editora_nome,
    c.nome AS categoria_nome,
    COALESCE(ex.total_exemplares, 0) AS total_exemplares,
    COALESCE(ex.exemplares_disponiveis, 0) AS exemplares_disponiveis,
    COALESCE(aut.autores_nomes, '') AS autores_nomes
  FROM livros l
  LEFT JOIN editoras e ON l.editora_id = e.id
  LEFT JOIN categorias c ON l.categoria_id = c.id
  LEFT JOIN (
    SELECT
      livro_id,
      COUNT(*)::int AS total_exemplares,
      COUNT(*) FILTER (WHERE disponivel = true)::int AS exemplares_disponiveis
    FROM exemplares
    GROUP BY livro_id
  ) ex ON ex.livro_id = l.id
  LEFT JOIN (
    SELECT
      la.livro_id,
      STRING_AGG(a.nome, ', ' ORDER BY a.nome) AS autores_nomes
    FROM livro_autores la
    JOIN autores a ON a.id = la.autor_id
    GROUP BY la.livro_id
  ) aut ON aut.livro_id = l.id
`;

router.get('/', async (req, res) => {
  try {
    const result = await pool.query(
      `${baseLivroSelect}
       WHERE l.biblioteca_id = $1
       ORDER BY l.titulo`,
      [req.usuario.biblioteca_id]
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Erro ao buscar livros:', error);
    res.status(500).json({ error: 'Erro ao buscar livros' });
  }
});

router.get('/search', async (req, res) => {
  const { q } = req.query;
  if (!q) return res.json([]);

  try {
    const result = await pool.query(
      `${baseLivroSelect}
       WHERE l.biblioteca_id = $1
         AND (
           l.titulo ILIKE $2 OR
           COALESCE(l.subtitulo, '') ILIKE $2 OR
           COALESCE(l.isbn, '') ILIKE $2 OR
           COALESCE(e.nome, '') ILIKE $2 OR
           COALESCE(c.nome, '') ILIKE $2 OR
           COALESCE(aut.autores_nomes, '') ILIKE $2
         )
       ORDER BY l.titulo
       LIMIT 50`,
      [req.usuario.biblioteca_id, `%${q}%`]
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Erro ao buscar livros:', error);
    res.status(500).json({ error: 'Erro ao buscar livros' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const result = await pool.query(
      `${baseLivroSelect}
       WHERE l.id = $1 AND l.biblioteca_id = $2`,
      [req.params.id, req.usuario.biblioteca_id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Livro não encontrado' });
    }

    const autoresResult = await pool.query(
      `SELECT a.id, a.nome
         FROM livro_autores la
         JOIN autores a ON a.id = la.autor_id
        WHERE la.livro_id = $1
        ORDER BY a.nome`,
      [req.params.id]
    );

    res.json({
      ...result.rows[0],
      autores: autoresResult.rows,
      autores_ids: autoresResult.rows.map((autor) => autor.id)
    });
  } catch (error) {
    console.error('Erro ao buscar livro:', error);
    res.status(500).json({ error: 'Erro ao buscar livro' });
  }
});

router.post('/', async (req, res) => {
  const {
    titulo, subtitulo, isbn, editora_id, categoria_id, ano_publicacao,
    edicao, idioma, paginas, sinopse, capa_url,
    capa_small_url, capa_medium_url, capa_large_url,
    openlibrary_id, cadastrado_via_isbn,
    autores, autores_nomes,
    editora_nome_nova, categoria_nome_nova,
    num_exemplares
  } = req.body;

  const anoPublicacaoNum = toIntOrNull(ano_publicacao);
  const paginasNum = toIntOrNull(paginas);
  const numExemplaresNum = Math.max(1, toIntOrNull(num_exemplares) || 1);
  const normalizedIsbn = normalizeIsbn(isbn);

  if (!titulo) {
    return res.status(400).json({ error: 'Título é obrigatório' });
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    if (normalizedIsbn) {
      const existingLivro = await findLivroByIsbn(client, req.usuario.biblioteca_id, normalizedIsbn);
      if (existingLivro) {
        await client.query('ROLLBACK');
        return res.status(409).json({
          error: 'Já existe um livro cadastrado com este ISBN.',
          details: 'Para o mesmo ISBN, edite o livro existente ou cadastre novos exemplares nele.',
          livro_existente: existingLivro
        });
      }
    }

    const editoraId = await resolveEditoraId(client, req.usuario.biblioteca_id, editora_id, editora_nome_nova);
    const categoriaId = await resolveCategoriaId(client, req.usuario.biblioteca_id, categoria_id, categoria_nome_nova);

    const livroResult = await client.query(
      `INSERT INTO livros (
        biblioteca_id, titulo, subtitulo, isbn,
        editora_id, categoria_id, ano_publicacao, edicao, idioma, paginas,
        sinopse, capa_url, capa_small_url, capa_medium_url, capa_large_url,
        openlibrary_id, cadastrado_via_isbn, exemplares, exemplares_disponiveis
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)
      RETURNING *`,
      [
        req.usuario.biblioteca_id,
        titulo,
        subtitulo || null,
        normalizedIsbn,
        editoraId,
        categoriaId,
        anoPublicacaoNum,
        edicao || null,
        idioma || 'Português',
        paginasNum,
        sinopse || null,
        capa_url || null,
        capa_small_url || null,
        capa_medium_url || null,
        capa_large_url || null,
        openlibrary_id || null,
        cadastrado_via_isbn === true,
        numExemplaresNum,
        numExemplaresNum
      ]
    );

    const livro = livroResult.rows[0];

    const listaAutores = parseAutoresInput(autores, autores_nomes);
    for (const autor of listaAutores) {
      const autorId = await resolveAutorId(client, req.usuario.biblioteca_id, autor);
      if (!autorId) continue;
      await client.query(
        'INSERT INTO livro_autores (livro_id, autor_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
        [livro.id, autorId]
      );
    }

    for (let i = 1; i <= numExemplaresNum; i += 1) {
      const codigoExemplar = `LIV${livro.id}-${String(i).padStart(3, '0')}`;
      await client.query(
        `INSERT INTO exemplares (
          livro_id, codigo_exemplar, numero_exemplar, status, disponivel
        ) VALUES ($1, $2, $3, 'disponivel', true)`,
        [livro.id, codigoExemplar, i]
      );
    }

    await client.query('COMMIT');

    const final = await pool.query(
      `${baseLivroSelect} WHERE l.id = $1 AND l.biblioteca_id = $2`,
      [livro.id, req.usuario.biblioteca_id]
    );

    res.status(201).json(final.rows[0]);
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Erro ao criar livro:', error);
    res.status(500).json({ error: 'Erro ao criar livro', details: error.message });
  } finally {
    client.release();
  }
});


router.post('/:id/exemplares', async (req, res) => {
  const { id } = req.params;
  const quantidade = Math.max(1, toIntOrNull(req.body?.quantidade) || 0);

  if (!quantidade) {
    return res.status(400).json({ error: 'Informe uma quantidade válida de exemplares.' });
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const livroResult = await client.query(
      `${baseLivroSelect} WHERE l.id = $1 AND l.biblioteca_id = $2`,
      [id, req.usuario.biblioteca_id]
    );

    if (livroResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Livro não encontrado' });
    }

    const livro = livroResult.rows[0];

    const maxNumeroResult = await client.query(
      `SELECT COALESCE(MAX(numero_exemplar), 0)::int AS max_numero
         FROM exemplares
        WHERE livro_id = $1`,
      [id]
    );

    const atualExemplares = Number(livro.total_exemplares || livro.exemplares || 0);
    const atualDisponiveis = Number(livro.exemplares_disponiveis || 0);
    const maxNumero = Number(maxNumeroResult.rows[0]?.max_numero || 0);
    const novosExemplares = [];

    for (let i = 1; i <= quantidade; i += 1) {
      const numeroExemplar = maxNumero + i;
      const codigoExemplar = `LIV${id}-${String(numeroExemplar).padStart(3, '0')}`;
      const inserted = await client.query(
        `INSERT INTO exemplares (
          livro_id, codigo_exemplar, numero_exemplar, status, disponivel
        ) VALUES ($1, $2, $3, 'disponivel', true)
        RETURNING id, livro_id, codigo_exemplar, numero_exemplar, status, disponivel`,
        [id, codigoExemplar, numeroExemplar]
      );
      novosExemplares.push(inserted.rows[0]);
    }

    await client.query(
      `UPDATE livros
          SET exemplares = $1,
              exemplares_disponiveis = $2,
              atualizado_em = CURRENT_TIMESTAMP
        WHERE id = $3 AND biblioteca_id = $4`,
      [atualExemplares + quantidade, atualDisponiveis + quantidade, id, req.usuario.biblioteca_id]
    );

    await client.query('COMMIT');

    const final = await pool.query(
      `${baseLivroSelect} WHERE l.id = $1 AND l.biblioteca_id = $2`,
      [id, req.usuario.biblioteca_id]
    );

    return res.status(201).json({
      message: `${quantidade} exemplar(es) adicionado(s) com sucesso.`,
      quantidade_adicionada: quantidade,
      livro: final.rows[0],
      exemplares_criados: novosExemplares
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Erro ao adicionar exemplares:', error);
    return res.status(500).json({ error: 'Erro ao adicionar exemplares', details: error.message });
  } finally {
    client.release();
  }
});

router.put('/:id', async (req, res) => {
  const { id } = req.params;
  const {
    titulo, subtitulo, isbn, editora_id, categoria_id, ano_publicacao,
    edicao, idioma, paginas, sinopse, capa_url,
    capa_small_url, capa_medium_url, capa_large_url,
    openlibrary_id, cadastrado_via_isbn,
    autores, autores_nomes,
    editora_nome_nova, categoria_nome_nova
  } = req.body;

  const normalizedIsbn = normalizeIsbn(isbn);

  if (!titulo) {
    return res.status(400).json({ error: 'Título é obrigatório' });
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    if (normalizedIsbn) {
      const existingLivro = await findLivroByIsbn(client, req.usuario.biblioteca_id, normalizedIsbn, id);
      if (existingLivro) {
        await client.query('ROLLBACK');
        return res.status(409).json({
          error: 'Já existe outro livro cadastrado com este ISBN.',
          details: 'ISBN identifica a mesma edição. Edite o cadastro existente em vez de duplicar o livro.',
          livro_existente: existingLivro
        });
      }
    }

    const editoraId = await resolveEditoraId(client, req.usuario.biblioteca_id, editora_id, editora_nome_nova);
    const categoriaId = await resolveCategoriaId(client, req.usuario.biblioteca_id, categoria_id, categoria_nome_nova);

    const result = await client.query(
      `UPDATE livros SET
        titulo = $1,
        subtitulo = $2,
        isbn = $3,
        editora_id = $4,
        categoria_id = $5,
        ano_publicacao = $6,
        edicao = $7,
        idioma = $8,
        paginas = $9,
        sinopse = $10,
        capa_url = $11,
        capa_small_url = $12,
        capa_medium_url = $13,
        capa_large_url = $14,
        openlibrary_id = $15,
        cadastrado_via_isbn = $16,
        atualizado_em = CURRENT_TIMESTAMP
      WHERE id = $17 AND biblioteca_id = $18
      RETURNING *`,
      [
        titulo,
        subtitulo || null,
        normalizedIsbn,
        editoraId,
        categoriaId,
        toIntOrNull(ano_publicacao),
        edicao || null,
        idioma || 'Português',
        toIntOrNull(paginas),
        sinopse || null,
        capa_url || null,
        capa_small_url || null,
        capa_medium_url || null,
        capa_large_url || null,
        openlibrary_id || null,
        cadastrado_via_isbn === true,
        id,
        req.usuario.biblioteca_id
      ]
    );

    if (result.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Livro não encontrado' });
    }

    await client.query('DELETE FROM livro_autores WHERE livro_id = $1', [id]);
    const listaAutores = parseAutoresInput(autores, autores_nomes);
    for (const autor of listaAutores) {
      const autorId = await resolveAutorId(client, req.usuario.biblioteca_id, autor);
      if (!autorId) continue;
      await client.query(
        'INSERT INTO livro_autores (livro_id, autor_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
        [id, autorId]
      );
    }

    await client.query('COMMIT');

    const final = await pool.query(
      `${baseLivroSelect} WHERE l.id = $1 AND l.biblioteca_id = $2`,
      [id, req.usuario.biblioteca_id]
    );

    res.json(final.rows[0]);
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Erro ao atualizar livro:', error);
    res.status(500).json({ error: 'Erro ao atualizar livro', details: error.message });
  } finally {
    client.release();
  }
});

router.delete('/:id', async (req, res) => {
  const { id } = req.params;

  try {
    const emprestimos = await pool.query(
      `SELECT COUNT(*)
         FROM emprestimos e
         JOIN exemplares ex ON ex.id = e.exemplar_id
        WHERE ex.livro_id = $1 AND e.status = 'ativo'`,
      [id]
    );

    if (parseInt(emprestimos.rows[0].count, 10) > 0) {
      return res.status(400).json({ error: 'Não é possível excluir livro com empréstimos ativos' });
    }

    const result = await pool.query(
      'DELETE FROM livros WHERE id = $1 AND biblioteca_id = $2 RETURNING *',
      [id, req.usuario.biblioteca_id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Livro não encontrado' });
    }

    res.json({ message: 'Livro excluído com sucesso', livro: result.rows[0] });
  } catch (error) {
    console.error('Erro ao excluir livro:', error);
    res.status(500).json({ error: 'Erro ao excluir livro' });
  }
});

module.exports = router;


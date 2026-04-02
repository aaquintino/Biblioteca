BEGIN;

CREATE TABLE IF NOT EXISTS isbn_cache (
  id SERIAL PRIMARY KEY,
  isbn_normalizado VARCHAR(20) NOT NULL UNIQUE,
  fonte VARCHAR(50),
  fonte_detalhe VARCHAR(100),
  titulo TEXT,
  subtitulo TEXT,
  autores JSONB NOT NULL DEFAULT '[]'::jsonb,
  editora TEXT,
  categorias JSONB NOT NULL DEFAULT '[]'::jsonb,
  ano_publicacao INTEGER,
  paginas INTEGER,
  sinopse TEXT,
  capa_url TEXT,
  capa_small_url TEXT,
  capa_medium_url TEXT,
  capa_large_url TEXT,
  google_books_id TEXT,
  openlibrary_id TEXT,
  payload JSONB,
  score INTEGER,
  sucesso BOOLEAN NOT NULL DEFAULT true,
  criado_em TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  atualizado_em TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_isbn_cache_atualizado_em ON isbn_cache (atualizado_em DESC);
CREATE INDEX IF NOT EXISTS idx_isbn_cache_fonte ON isbn_cache (fonte);

COMMIT;

-- Biblioteca IPB - Patch de schema (mínimo)
-- Execute no MESMO banco usado pelo backend.

BEGIN;

-- AUTORES: campos usados no formulário/backend
ALTER TABLE autores
  ADD COLUMN IF NOT EXISTS nacionalidade VARCHAR(100),
  ADD COLUMN IF NOT EXISTS biografia TEXT;

-- Tabela de relacionamento Livro x Autor (N:N)
CREATE TABLE IF NOT EXISTS livro_autores (
  livro_id INT NOT NULL REFERENCES livros(id) ON DELETE CASCADE,
  autor_id INT NOT NULL REFERENCES autores(id) ON DELETE CASCADE,
  PRIMARY KEY (livro_id, autor_id)
);

COMMIT;

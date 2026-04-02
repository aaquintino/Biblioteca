BEGIN;

ALTER TABLE emprestimos
  ADD COLUMN IF NOT EXISTS data_emprestimo DATE NOT NULL DEFAULT CURRENT_DATE,
  ADD COLUMN IF NOT EXISTS dias_prazo INTEGER NOT NULL DEFAULT 14,
  ADD COLUMN IF NOT EXISTS data_devolucao_prevista DATE,
  ADD COLUMN IF NOT EXISTS data_devolucao_real DATE,
  ADD COLUMN IF NOT EXISTS renovacoes INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS max_renovacoes INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS bibliotecario_emprestimo_id INTEGER,
  ADD COLUMN IF NOT EXISTS bibliotecario_devolucao_id INTEGER,
  ADD COLUMN IF NOT EXISTS observacoes TEXT,
  ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'ativo';

UPDATE emprestimos
SET dias_prazo = COALESCE(dias_prazo, 14)
WHERE dias_prazo IS NULL;

UPDATE emprestimos
SET data_devolucao_prevista = COALESCE(data_devolucao_prevista, (data_emprestimo + (COALESCE(dias_prazo,14) || ' day')::interval)::date)
WHERE data_devolucao_prevista IS NULL;

ALTER TABLE emprestimos DROP CONSTRAINT IF EXISTS emprestimos_status_check;
ALTER TABLE emprestimos
  ADD CONSTRAINT emprestimos_status_check
  CHECK (status IN ('ativo','devolvido','atrasado','perdido','danificado','cancelado'));

CREATE TABLE IF NOT EXISTS renovacoes (
  id SERIAL PRIMARY KEY,
  emprestimo_id INTEGER NOT NULL REFERENCES emprestimos(id) ON DELETE CASCADE,
  data_renovacao DATE NOT NULL DEFAULT CURRENT_DATE
);

ALTER TABLE exemplares
  ADD COLUMN IF NOT EXISTS status VARCHAR(30) NOT NULL DEFAULT 'disponivel';

ALTER TABLE exemplares
  ADD COLUMN IF NOT EXISTS criado_em TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP;

ALTER TABLE exemplares
  ADD COLUMN IF NOT EXISTS atualizado_em TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP;

ALTER TABLE exemplares DROP CONSTRAINT IF EXISTS exemplares_status_check;
ALTER TABLE exemplares
  ADD CONSTRAINT exemplares_status_check
  CHECK (status IN ('disponivel','emprestado','reservado','perdido','danificado','reposicao_pendente','indisponivel'));

UPDATE exemplares
SET status = CASE
  WHEN COALESCE(disponivel, true) = true THEN 'disponivel'
  ELSE 'emprestado'
END
WHERE status IS NULL OR status = '';

ALTER TABLE reservas
  ADD COLUMN IF NOT EXISTS data_reserva DATE NOT NULL DEFAULT CURRENT_DATE,
  ADD COLUMN IF NOT EXISTS data_expiracao DATE,
  ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'ativa',
  ADD COLUMN IF NOT EXISTS observacoes TEXT;

UPDATE reservas
SET data_expiracao = COALESCE(data_expiracao, data_reserva + INTERVAL '2 day')
WHERE data_expiracao IS NULL;

ALTER TABLE reservas DROP CONSTRAINT IF EXISTS reservas_status_check;
ALTER TABLE reservas
  ADD CONSTRAINT reservas_status_check
  CHECK (status IN ('ativa','atendida','cancelada','expirada'));

CREATE INDEX IF NOT EXISTS idx_reservas_livro_data_status
ON reservas (livro_id, data_reserva, data_expiracao, status);

CREATE INDEX IF NOT EXISTS idx_emprestimos_exemplar_status_data
ON emprestimos (exemplar_id, status, data_devolucao_prevista);

CREATE TABLE IF NOT EXISTS ocorrencias_emprestimo (
  id SERIAL PRIMARY KEY,
  emprestimo_id INTEGER NOT NULL REFERENCES emprestimos(id) ON DELETE CASCADE,
  membro_id INTEGER NOT NULL REFERENCES membros(id) ON DELETE CASCADE,
  livro_id INTEGER NOT NULL REFERENCES livros(id) ON DELETE CASCADE,
  exemplar_id INTEGER REFERENCES exemplares(id) ON DELETE SET NULL,
  tipo_ocorrencia VARCHAR(20) NOT NULL,
  descricao TEXT,
  data_ocorrencia DATE NOT NULL DEFAULT CURRENT_DATE,
  prazo_reposicao DATE NOT NULL,
  status_reposicao VARCHAR(20) NOT NULL DEFAULT 'pendente',
  data_reposicao DATE,
  observacoes TEXT,
  created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE ocorrencias_emprestimo DROP CONSTRAINT IF EXISTS ocorrencias_emprestimo_tipo_check;
ALTER TABLE ocorrencias_emprestimo
  ADD CONSTRAINT ocorrencias_emprestimo_tipo_check
  CHECK (tipo_ocorrencia IN ('perda','dano'));

ALTER TABLE ocorrencias_emprestimo DROP CONSTRAINT IF EXISTS ocorrencias_emprestimo_status_check;
ALTER TABLE ocorrencias_emprestimo
  ADD CONSTRAINT ocorrencias_emprestimo_status_check
  CHECK (status_reposicao IN ('pendente','reposto','substituido','cancelado'));

CREATE INDEX IF NOT EXISTS idx_ocorrencias_emprestimo_membro ON ocorrencias_emprestimo(membro_id);
CREATE INDEX IF NOT EXISTS idx_ocorrencias_emprestimo_status ON ocorrencias_emprestimo(status_reposicao);

CREATE OR REPLACE VIEW vw_membros_bloqueados AS
SELECT
  o.membro_id,
  COUNT(*) AS total_pendencias,
  MIN(o.prazo_reposicao) AS menor_prazo_reposicao
FROM ocorrencias_emprestimo o
WHERE o.status_reposicao = 'pendente'
GROUP BY o.membro_id;

COMMIT;

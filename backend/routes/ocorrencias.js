const express = require('express');
const pool = require('../config/database');

const router = express.Router();

const ocorrenciaSelect = `
  SELECT
    o.*,
    m.nome_completo AS membro_nome,
    l.titulo AS livro_titulo,
    ex.codigo_exemplar,
    ex.numero_exemplar,
    CASE
      WHEN o.status_reposicao = 'pendente' AND o.prazo_reposicao < CURRENT_DATE THEN 'vencida'
      ELSE o.status_reposicao
    END AS situacao
  FROM ocorrencias_emprestimo o
  JOIN membros m ON m.id = o.membro_id
  JOIN livros l ON l.id = o.livro_id
  LEFT JOIN exemplares ex ON ex.id = o.exemplar_id
`;

router.get('/', async (req, res) => {
  try {
    const result = await pool.query(
      `${ocorrenciaSelect}
       WHERE m.biblioteca_id = $1
       ORDER BY o.status_reposicao = 'pendente' DESC, o.prazo_reposicao ASC, o.id DESC`,
      [req.usuario?.biblioteca_id || 1]
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Erro ao listar ocorrências:', error);
    res.status(500).json({ error: 'Erro ao listar ocorrências' });
  }
});

router.put('/:id/concluir', async (req, res) => {
  const { status_reposicao = 'reposto', observacoes } = req.body;
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    if (!['reposto', 'substituido', 'cancelado'].includes(status_reposicao)) {
      throw new Error('Status de reposição inválido');
    }

    const current = await client.query(
      `${ocorrenciaSelect}
       WHERE o.id = $1`,
      [req.params.id]
    );

    if (current.rows.length === 0) {
      throw new Error('Ocorrência não encontrada');
    }

    const ocorrencia = current.rows[0];
    if (ocorrencia.status_reposicao !== 'pendente') {
      throw new Error('A ocorrência já foi concluída');
    }

    await client.query(
      `UPDATE ocorrencias_emprestimo
          SET status_reposicao = $1,
              data_reposicao = CURRENT_DATE,
              observacoes = COALESCE($2, observacoes),
              updated_at = CURRENT_TIMESTAMP
        WHERE id = $3`,
      [status_reposicao, observacoes || null, req.params.id]
    );

    if (['reposto', 'substituido'].includes(status_reposicao)) {
      const nextNumberResult = await client.query(
        `SELECT COALESCE(MAX(numero_exemplar), 0)::int AS max_num
           FROM exemplares
          WHERE livro_id = $1`,
        [ocorrencia.livro_id]
      );
      const nextNumber = (nextNumberResult.rows[0]?.max_num || 0) + 1;
      const codigo = `LIV${ocorrencia.livro_id}-${String(nextNumber).padStart(3, '0')}`;

      await client.query(
        `INSERT INTO exemplares (
          livro_id, codigo_exemplar, numero_exemplar, disponivel, status, criado_em, atualizado_em
        ) VALUES ($1,$2,$3,true,'disponivel',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)`,
        [ocorrencia.livro_id, codigo, nextNumber]
      );

      await client.query(
        `UPDATE livros
            SET exemplares = COALESCE(exemplares, 0) + 1,
                exemplares_disponiveis = COALESCE(exemplares_disponiveis, 0) + 1
          WHERE id = $1`,
        [ocorrencia.livro_id]
      );
    }

    await client.query('COMMIT');
    res.json({ message: 'Reposição concluída com sucesso' });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Erro ao concluir ocorrência:', error);
    res.status(400).json({ error: error.message || 'Erro ao concluir ocorrência' });
  } finally {
    client.release();
  }
});

module.exports = router;

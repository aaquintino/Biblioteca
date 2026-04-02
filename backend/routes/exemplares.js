const express = require('express');
const pool = require('../config/database');

const router = express.Router();

router.get('/disponiveis/count', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT COUNT(*)::int AS total_disponiveis
         FROM exemplares e
         JOIN livros l ON l.id = e.livro_id
        WHERE e.disponivel = true AND l.biblioteca_id = $1`,
      [req.usuario.biblioteca_id]
    );
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Erro ao contar exemplares disponíveis:', error);
    res.status(500).json({ error: 'Erro ao contar exemplares disponíveis' });
  }
});

router.get('/', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         e.id,
         e.livro_id,
         e.codigo_exemplar,
         e.numero_exemplar,
         e.disponivel,
         e.status,
         e.estado_conservacao,
         e.observacoes,
         e.criado_em,
         e.atualizado_em,
         l.titulo,
         l.isbn,
         l.subtitulo
       FROM exemplares e
       JOIN livros l ON l.id = e.livro_id
       WHERE l.biblioteca_id = $1
       ORDER BY e.id DESC
       LIMIT 50`,
      [req.usuario.biblioteca_id]
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Erro ao buscar exemplares:', error);
    res.status(500).json({ error: 'Erro ao buscar exemplares' });
  }
});

router.get('/livro/:livro_id', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         e.id,
         e.livro_id,
         e.codigo_exemplar,
         e.numero_exemplar,
         e.disponivel,
         e.status,
         e.estado_conservacao,
         e.observacoes,
         e.criado_em,
         e.atualizado_em
       FROM exemplares e
       JOIN livros l ON l.id = e.livro_id
       WHERE e.livro_id = $1 AND l.biblioteca_id = $2
       ORDER BY e.numero_exemplar`,
      [req.params.livro_id, req.usuario.biblioteca_id]
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Erro ao buscar exemplares do livro:', error);
    res.status(500).json({ error: 'Erro ao buscar exemplares do livro' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         e.id,
         e.livro_id,
         e.codigo_exemplar,
         e.numero_exemplar,
         e.disponivel,
         e.status,
         e.estado_conservacao,
         e.observacoes,
         e.criado_em,
         e.atualizado_em,
         l.titulo,
         l.isbn,
         l.subtitulo,
         l.ano_publicacao
       FROM exemplares e
       JOIN livros l ON l.id = e.livro_id
       WHERE e.id = $1 AND l.biblioteca_id = $2`,
      [req.params.id, req.usuario.biblioteca_id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Exemplar não encontrado' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error('Erro ao buscar exemplar:', error);
    res.status(500).json({ error: 'Erro ao buscar exemplar' });
  }
});

router.put('/:id/disponibilidade', async (req, res) => {
  const { disponivel } = req.body;

  try {
    const status = disponivel ? 'disponivel' : 'indisponivel';
    const result = await pool.query(
      `UPDATE exemplares
          SET disponivel = $1,
              status = $2,
              atualizado_em = CURRENT_TIMESTAMP
        WHERE id = $3
        RETURNING *`,
      [Boolean(disponivel), status, req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Exemplar não encontrado' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error('Erro ao atualizar disponibilidade:', error);
    res.status(500).json({ error: 'Erro ao atualizar disponibilidade' });
  }
});

module.exports = router;

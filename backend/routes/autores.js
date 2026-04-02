const express = require('express');
const pool = require('../config/database');

const router = express.Router();

// GET /api/autores - Listar todos os autores
router.get('/', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM autores WHERE biblioteca_id = $1 ORDER BY nome',
      [req.usuario.biblioteca_id]
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Erro ao buscar autores:', error);
    res.status(500).json({ error: 'Erro ao buscar autores' });
  }
});

// GET /api/autores/search?q=termo - Buscar autor por nome
router.get('/search', async (req, res) => {
  const { q } = req.query;
  
  try {
    const result = await pool.query(
      'SELECT * FROM autores WHERE biblioteca_id = $1 AND nome ILIKE $2 ORDER BY nome LIMIT 20',
      [req.usuario.biblioteca_id, `%${q}%`]
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Erro ao buscar autores:', error);
    res.status(500).json({ error: 'Erro ao buscar autores' });
  }
});

// GET /api/autores/:id - Buscar autor por ID
router.get('/:id', async (req, res) => {
  const { id } = req.params;

  try {
    const result = await pool.query(
      'SELECT * FROM autores WHERE id = $1 AND biblioteca_id = $2',
      [id, req.usuario.biblioteca_id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Autor não encontrado' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error('Erro ao buscar autor:', error);
    res.status(500).json({ error: 'Erro ao buscar autor' });
  }
});

// POST /api/autores - Criar novo autor
router.post('/', async (req, res) => {
  const { nome, biografia, nacionalidade, data_nascimento, data_falecimento, foto_url } = req.body;

  if (!nome) {
    return res.status(400).json({ error: 'Nome é obrigatório' });
  }

  try {
    // Verificar se já existe
    const existing = await pool.query(
      'SELECT id FROM autores WHERE nome = $1 AND biblioteca_id = $2',
      [nome, req.usuario.biblioteca_id]
    );

    if (existing.rows.length > 0) {
      return res.status(400).json({ error: 'Autor já cadastrado' });
    }

    const result = await pool.query(
      `INSERT INTO autores (biblioteca_id, nome, biografia, nacionalidade, data_nascimento, data_falecimento, foto_url)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [req.usuario.biblioteca_id, nome, biografia, nacionalidade, data_nascimento, data_falecimento, foto_url]
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Erro ao criar autor:', error);
    res.status(500).json({ error: 'Erro ao criar autor' });
  }
});

// PUT /api/autores/:id - Atualizar autor
router.put('/:id', async (req, res) => {
  const { id } = req.params;
  const { nome, biografia, nacionalidade, data_nascimento, data_falecimento, foto_url } = req.body;

  if (!nome) {
    return res.status(400).json({ error: 'Nome é obrigatório' });
  }

  try {
    const result = await pool.query(
      `UPDATE autores 
       SET nome = $1, biografia = $2, nacionalidade = $3, 
           data_nascimento = $4, data_falecimento = $5, foto_url = $6, 
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $7 AND biblioteca_id = $8
       RETURNING *`,
      [nome, biografia, nacionalidade, data_nascimento, data_falecimento, foto_url, id, req.usuario.biblioteca_id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Autor não encontrado' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error('Erro ao atualizar autor:', error);
    res.status(500).json({ error: 'Erro ao atualizar autor' });
  }
});

// DELETE /api/autores/:id - Deletar autor
router.delete('/:id', async (req, res) => {
  const { id } = req.params;

  try {
    // Verificar se tem livros vinculados
    const livros = await pool.query(
      'SELECT COUNT(*) FROM livro_autores WHERE autor_id = $1',
      [id]
    );

    if (parseInt(livros.rows[0].count) > 0) {
      return res.status(400).json({ 
        error: 'Não é possível excluir autor com livros vinculados',
        livros_count: parseInt(livros.rows[0].count)
      });
    }

    const result = await pool.query(
      'DELETE FROM autores WHERE id = $1 AND biblioteca_id = $2 RETURNING *',
      [id, req.usuario.biblioteca_id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Autor não encontrado' });
    }

    res.json({ message: 'Autor excluído com sucesso', autor: result.rows[0] });
  } catch (error) {
    console.error('Erro ao excluir autor:', error);
    res.status(500).json({ error: 'Erro ao excluir autor' });
  }
});

module.exports = router;

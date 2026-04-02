const express = require('express');
const pool = require('../config/database');

const router = express.Router();

// GET /api/categorias - Listar todas as categorias
router.get('/', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM categorias WHERE biblioteca_id = $1 ORDER BY nome',
      [req.usuario.biblioteca_id]
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Erro ao buscar categorias:', error);
    res.status(500).json({ error: 'Erro ao buscar categorias' });
  }
});

// GET /api/categorias/search?q=termo - Buscar categoria
router.get('/search', async (req, res) => {
  const { q } = req.query;
  
  try {
    const result = await pool.query(
      'SELECT * FROM categorias WHERE biblioteca_id = $1 AND nome ILIKE $2 ORDER BY nome LIMIT 20',
      [req.usuario.biblioteca_id, `%${q}%`]
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Erro ao buscar categorias:', error);
    res.status(500).json({ error: 'Erro ao buscar categorias' });
  }
});

// GET /api/categorias/:id - Buscar categoria por ID
router.get('/:id', async (req, res) => {
  const { id } = req.params;

  try {
    const result = await pool.query(
      'SELECT * FROM categorias WHERE id = $1 AND biblioteca_id = $2',
      [id, req.usuario.biblioteca_id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Categoria não encontrada' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error('Erro ao buscar categoria:', error);
    res.status(500).json({ error: 'Erro ao buscar categoria' });
  }
});

// POST /api/categorias - Criar nova categoria
router.post('/', async (req, res) => {
  const { nome, descricao, cor } = req.body;

  if (!nome) {
    return res.status(400).json({ error: 'Nome é obrigatório' });
  }

  try {
    // Verificar se já existe
    const existing = await pool.query(
      'SELECT id FROM categorias WHERE nome = $1 AND biblioteca_id = $2',
      [nome, req.usuario.biblioteca_id]
    );

    if (existing.rows.length > 0) {
      return res.status(400).json({ error: 'Categoria já cadastrada' });
    }

    const result = await pool.query(
      `INSERT INTO categorias (biblioteca_id, nome, descricao, cor)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [req.usuario.biblioteca_id, nome, descricao, cor]
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Erro ao criar categoria:', error);
    res.status(500).json({ error: 'Erro ao criar categoria' });
  }
});

// PUT /api/categorias/:id - Atualizar categoria
router.put('/:id', async (req, res) => {
  const { id } = req.params;
  const { nome, descricao, cor } = req.body;

  if (!nome) {
    return res.status(400).json({ error: 'Nome é obrigatório' });
  }

  try {
    const result = await pool.query(
      `UPDATE categorias 
       SET nome = $1, descricao = $2, cor = $3, updated_at = CURRENT_TIMESTAMP
       WHERE id = $4 AND biblioteca_id = $5
       RETURNING *`,
      [nome, descricao, cor, id, req.usuario.biblioteca_id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Categoria não encontrada' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error('Erro ao atualizar categoria:', error);
    res.status(500).json({ error: 'Erro ao atualizar categoria' });
  }
});

// DELETE /api/categorias/:id - Deletar categoria
router.delete('/:id', async (req, res) => {
  const { id } = req.params;

  try {
    // Verificar se tem livros vinculados
    const livros = await pool.query(
      'SELECT COUNT(*) FROM livros WHERE categoria_id = $1',
      [id]
    );

    if (parseInt(livros.rows[0].count) > 0) {
      return res.status(400).json({ 
        error: 'Não é possível excluir categoria com livros vinculados',
        livros_count: parseInt(livros.rows[0].count)
      });
    }

    const result = await pool.query(
      'DELETE FROM categorias WHERE id = $1 AND biblioteca_id = $2 RETURNING *',
      [id, req.usuario.biblioteca_id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Categoria não encontrada' });
    }

    res.json({ message: 'Categoria excluída com sucesso', categoria: result.rows[0] });
  } catch (error) {
    console.error('Erro ao excluir categoria:', error);
    res.status(500).json({ error: 'Erro ao excluir categoria' });
  }
});

module.exports = router;

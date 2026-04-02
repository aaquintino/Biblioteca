const express = require('express');
const pool = require('../config/database');

const router = express.Router();

// GET /api/editoras - Listar todas as editoras
router.get('/', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM editoras WHERE biblioteca_id = $1 ORDER BY nome',
      [req.usuario.biblioteca_id]
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Erro ao buscar editoras:', error);
    res.status(500).json({ error: 'Erro ao buscar editoras' });
  }
});

// GET /api/editoras/search?q=termo - Buscar editora
router.get('/search', async (req, res) => {
  const { q } = req.query;
  
  try {
    const result = await pool.query(
      'SELECT * FROM editoras WHERE biblioteca_id = $1 AND nome ILIKE $2 ORDER BY nome LIMIT 20',
      [req.usuario.biblioteca_id, `%${q}%`]
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Erro ao buscar editoras:', error);
    res.status(500).json({ error: 'Erro ao buscar editoras' });
  }
});

// GET /api/editoras/:id - Buscar editora por ID
router.get('/:id', async (req, res) => {
  const { id } = req.params;

  try {
    const result = await pool.query(
      'SELECT * FROM editoras WHERE id = $1 AND biblioteca_id = $2',
      [id, req.usuario.biblioteca_id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Editora não encontrada' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error('Erro ao buscar editora:', error);
    res.status(500).json({ error: 'Erro ao buscar editora' });
  }
});

// POST /api/editoras - Criar nova editora
router.post('/', async (req, res) => {
  const { nome, cnpj, telefone, email, site, endereco, cidade, estado, pais } = req.body;

  if (!nome) {
    return res.status(400).json({ error: 'Nome é obrigatório' });
  }

  try {
    // Verificar se já existe
    const existing = await pool.query(
      'SELECT id FROM editoras WHERE nome = $1 AND biblioteca_id = $2',
      [nome, req.usuario.biblioteca_id]
    );

    if (existing.rows.length > 0) {
      return res.status(400).json({ error: 'Editora já cadastrada' });
    }

    const result = await pool.query(
      `INSERT INTO editoras (biblioteca_id, nome, cnpj, telefone, email, site, endereco, cidade, estado, pais)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING *`,
      [req.usuario.biblioteca_id, nome, cnpj, telefone, email, site, endereco, cidade, estado, pais]
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Erro ao criar editora:', error);
    res.status(500).json({ error: 'Erro ao criar editora' });
  }
});

// PUT /api/editoras/:id - Atualizar editora
router.put('/:id', async (req, res) => {
  const { id } = req.params;
  const { nome, cnpj, telefone, email, site, endereco, cidade, estado, pais } = req.body;

  if (!nome) {
    return res.status(400).json({ error: 'Nome é obrigatório' });
  }

  try {
    const result = await pool.query(
      `UPDATE editoras 
       SET nome = $1, cnpj = $2, telefone = $3, email = $4, site = $5, 
           endereco = $6, cidade = $7, estado = $8, pais = $9, 
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $10 AND biblioteca_id = $11
       RETURNING *`,
      [nome, cnpj, telefone, email, site, endereco, cidade, estado, pais, id, req.usuario.biblioteca_id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Editora não encontrada' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error('Erro ao atualizar editora:', error);
    res.status(500).json({ error: 'Erro ao atualizar editora' });
  }
});

// DELETE /api/editoras/:id - Deletar editora
router.delete('/:id', async (req, res) => {
  const { id } = req.params;

  try {
    // Verificar se tem livros vinculados
    const livros = await pool.query(
      'SELECT COUNT(*) FROM livros WHERE editora_id = $1',
      [id]
    );

    if (parseInt(livros.rows[0].count) > 0) {
      return res.status(400).json({ 
        error: 'Não é possível excluir editora com livros vinculados',
        livros_count: parseInt(livros.rows[0].count)
      });
    }

    const result = await pool.query(
      'DELETE FROM editoras WHERE id = $1 AND biblioteca_id = $2 RETURNING *',
      [id, req.usuario.biblioteca_id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Editora não encontrada' });
    }

    res.json({ message: 'Editora excluída com sucesso', editora: result.rows[0] });
  } catch (error) {
    console.error('Erro ao excluir editora:', error);
    res.status(500).json({ error: 'Erro ao excluir editora' });
  }
});

module.exports = router;

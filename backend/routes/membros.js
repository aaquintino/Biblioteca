const express = require('express');
const pool = require('../config/database');

const router = express.Router();

const membrosSelect = `
  SELECT id, biblioteca_id, nome_completo, cpf, data_nascimento, telefone, celular,
         email, cep, endereco, numero, complemento, bairro, cidade, estado,
         professor_ebd, cargo, observacoes, ativo, created_at, updated_at
  FROM membros
`;

router.get('/', async (req, res) => {
  const biblioteca_id = req.usuario?.biblioteca_id || 1;

  try {
    const result = await pool.query(
      `${membrosSelect} WHERE biblioteca_id = $1 ORDER BY nome_completo ASC`,
      [biblioteca_id]
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Erro ao listar membros:', error);
    res.status(500).json({ error: 'Erro ao listar membros' });
  }
});

router.get('/search', async (req, res) => {
  const { q } = req.query;
  const biblioteca_id = req.usuario?.biblioteca_id || 1;

  if (!q) {
    return res.status(400).json({ error: 'Parâmetro de busca (q) é obrigatório' });
  }

  try {
    const result = await pool.query(
      `${membrosSelect}
       WHERE biblioteca_id = $1
         AND (nome_completo ILIKE $2 OR COALESCE(cpf, '') LIKE $3)
       ORDER BY nome_completo ASC`,
      [biblioteca_id, `%${q}%`, `%${q}%`]
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Erro ao buscar membros:', error);
    res.status(500).json({ error: 'Erro ao buscar membros' });
  }
});

router.get('/:id', async (req, res) => {
  const { id } = req.params;
  const biblioteca_id = req.usuario?.biblioteca_id || 1;

  try {
    const result = await pool.query(
      `${membrosSelect} WHERE id = $1 AND biblioteca_id = $2`,
      [id, biblioteca_id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Membro não encontrado' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error('Erro ao buscar membro:', error);
    res.status(500).json({ error: 'Erro ao buscar membro' });
  }
});

router.post('/', async (req, res) => {
  const biblioteca_id = req.usuario?.biblioteca_id || 1;
  const {
    nome_completo, cpf, data_nascimento, telefone, celular, email, cep,
    endereco, numero, complemento, bairro, cidade, estado,
    professor_ebd, cargo, observacoes
  } = req.body;

  if (!nome_completo) {
    return res.status(400).json({ error: 'Nome completo é obrigatório' });
  }

  try {
    if (cpf) {
      const cpfExiste = await pool.query(
        'SELECT id FROM membros WHERE cpf = $1 AND biblioteca_id = $2',
        [cpf, biblioteca_id]
      );

      if (cpfExiste.rows.length > 0) {
        return res.status(400).json({ error: 'CPF já cadastrado' });
      }
    }

    const result = await pool.query(
      `INSERT INTO membros (
        biblioteca_id, nome_completo, cpf, data_nascimento, telefone, celular,
        email, cep, endereco, numero, complemento, bairro, cidade, estado,
        professor_ebd, cargo, observacoes, ativo
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,true)
      RETURNING *`,
      [
        biblioteca_id, nome_completo, cpf || null, data_nascimento || null,
        telefone || null, celular || null, email || null, cep || null,
        endereco || null, numero || null, complemento || null, bairro || null,
        cidade || null, estado || null, professor_ebd || false, cargo || null,
        observacoes || null
      ]
    );

    res.status(201).json({
      message: 'Membro cadastrado com sucesso',
      membro: result.rows[0]
    });
  } catch (error) {
    console.error('Erro ao criar membro:', error);
    res.status(500).json({ error: 'Erro ao criar membro', details: error.message });
  }
});

router.put('/:id', async (req, res) => {
  const { id } = req.params;
  const biblioteca_id = req.usuario?.biblioteca_id || 1;
  const {
    nome_completo, cpf, data_nascimento, telefone, celular, email, cep,
    endereco, numero, complemento, bairro, cidade, estado,
    professor_ebd, cargo, observacoes
  } = req.body;

  try {
    const membroExiste = await pool.query(
      'SELECT id FROM membros WHERE id = $1 AND biblioteca_id = $2',
      [id, biblioteca_id]
    );

    if (membroExiste.rows.length === 0) {
      return res.status(404).json({ error: 'Membro não encontrado' });
    }

    if (cpf) {
      const cpfExiste = await pool.query(
        'SELECT id FROM membros WHERE cpf = $1 AND id != $2 AND biblioteca_id = $3',
        [cpf, id, biblioteca_id]
      );

      if (cpfExiste.rows.length > 0) {
        return res.status(400).json({ error: 'CPF já cadastrado para outro membro' });
      }
    }

    const result = await pool.query(
      `UPDATE membros SET
        nome_completo = $1,
        cpf = $2,
        data_nascimento = $3,
        telefone = $4,
        celular = $5,
        email = $6,
        cep = $7,
        endereco = $8,
        numero = $9,
        complemento = $10,
        bairro = $11,
        cidade = $12,
        estado = $13,
        professor_ebd = $14,
        cargo = $15,
        observacoes = $16,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = $17 AND biblioteca_id = $18
      RETURNING *`,
      [
        nome_completo, cpf || null, data_nascimento || null, telefone || null,
        celular || null, email || null, cep || null, endereco || null,
        numero || null, complemento || null, bairro || null, cidade || null,
        estado || null, professor_ebd || false, cargo || null, observacoes || null,
        id, biblioteca_id
      ]
    );

    res.json({ message: 'Membro atualizado com sucesso', membro: result.rows[0] });
  } catch (error) {
    console.error('Erro ao atualizar membro:', error);
    res.status(500).json({ error: 'Erro ao atualizar membro', details: error.message });
  }
});

router.delete('/:id', async (req, res) => {
  const { id } = req.params;
  const biblioteca_id = req.usuario?.biblioteca_id || 1;

  try {
    const usuarioVinculado = await pool.query('SELECT id FROM usuarios WHERE membro_id = $1', [id]);
    if (usuarioVinculado.rows.length > 0) {
      return res.status(400).json({ error: 'Não é possível desativar um membro vinculado a um usuário do sistema' });
    }

    const emprestimosAtivos = await pool.query(
      `SELECT id FROM emprestimos WHERE membro_id = $1 AND status = 'ativo'`,
      [id]
    );
    if (emprestimosAtivos.rows.length > 0) {
      return res.status(400).json({ error: 'Não é possível desativar um membro com empréstimos ativos' });
    }

    const result = await pool.query(
      'UPDATE membros SET ativo = false, updated_at = CURRENT_TIMESTAMP WHERE id = $1 AND biblioteca_id = $2 RETURNING *',
      [id, biblioteca_id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Membro não encontrado' });
    }

    res.json({ message: 'Membro desativado com sucesso', membro: result.rows[0] });
  } catch (error) {
    console.error('Erro ao desativar membro:', error);
    res.status(500).json({ error: 'Erro ao desativar membro' });
  }
});

router.put('/:id/reativar', async (req, res) => {
  const { id } = req.params;
  const biblioteca_id = req.usuario?.biblioteca_id || 1;

  try {
    const result = await pool.query(
      'UPDATE membros SET ativo = true, updated_at = CURRENT_TIMESTAMP WHERE id = $1 AND biblioteca_id = $2 RETURNING *',
      [id, biblioteca_id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Membro não encontrado' });
    }

    res.json({ message: 'Membro reativado com sucesso', membro: result.rows[0] });
  } catch (error) {
    console.error('Erro ao reativar membro:', error);
    res.status(500).json({ error: 'Erro ao reativar membro' });
  }
});

module.exports = router;

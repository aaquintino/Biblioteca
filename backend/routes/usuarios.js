const express = require('express');
const bcrypt = require('bcryptjs');
const pool = require('../config/database');

const router = express.Router();

// Middleware para verificar se usuário pode gerenciar usuários (Admin ou Coordenador)
const checkPermission = (req, res, next) => {
  const userType = req.usuario?.tipo;

  if (!['admin', 'coordenador'].includes(userType)) {
    return res.status(403).json({
      error: 'Acesso negado. Apenas Admin e Coordenador podem gerenciar usuários.'
    });
  }

  next();
};

// Aplicar middleware em todas as rotas
router.use(checkPermission);

// GET /api/usuarios - Listar todos os usuários (com info do membro se vinculado)
router.get('/', async (req, res) => {
  const biblioteca_id = req.usuario?.biblioteca_id || 1;

  try {
    const result = await pool.query(
      `SELECT
        u.id, u.nome, u.username, u.email, u.tipo_usuario, u.tipo_usuario as tipo,
        u.ativo, u.membro_id,
        m.nome_completo as membro_nome, m.professor_ebd
      FROM usuarios u
      LEFT JOIN membros m ON u.membro_id = m.id
      WHERE u.biblioteca_id = $1
      ORDER BY u.nome ASC`,
      [biblioteca_id]
    );

    res.json(result.rows);
  } catch (error) {
    console.error('Erro ao listar usuários:', error);
    res.status(500).json({ error: 'Erro ao listar usuários' });
  }
});

// GET /api/usuarios/:id - Buscar usuário por ID
router.get('/:id', async (req, res) => {
  const { id } = req.params;
  const biblioteca_id = req.usuario?.biblioteca_id || 1;

  try {
    const result = await pool.query(
      `SELECT
        u.id, u.nome, u.username, u.email, u.tipo_usuario, u.tipo_usuario as tipo,
        u.ativo, u.membro_id,
        m.nome_completo as membro_nome, m.professor_ebd
      FROM usuarios u
      LEFT JOIN membros m ON u.membro_id = m.id
      WHERE u.id = $1 AND u.biblioteca_id = $2`,
      [id, biblioteca_id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Usuário não encontrado' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error('Erro ao buscar usuário:', error);
    res.status(500).json({ error: 'Erro ao buscar usuário' });
  }
});

// POST /api/usuarios - Criar novo usuário (com vínculo opcional a membro)
router.post('/', async (req, res) => {
  const biblioteca_id = req.usuario?.biblioteca_id || 1;
  const currentUserType = req.usuario?.tipo;

  const {
    nome,
    username,
    email,
    senha,
    tipo_usuario,
    membro_id
  } = req.body;

  // Validações
  if (!nome || !username || !senha) {
    return res.status(400).json({ error: 'Nome, username e senha são obrigatórios' });
  }

  const tiposValidos = ['admin', 'coordenador', 'bibliotecario'];
  const tipoFinal = String(tipo_usuario || 'bibliotecario').toLowerCase();

  if (!tiposValidos.includes(tipoFinal)) {
    return res.status(400).json({
      error: `tipo_usuario inválido. Use: ${tiposValidos.join(', ')}`
    });
  }

  // Coordenador não pode criar Admin ou Coordenador
  if (currentUserType === 'coordenador' && ['admin', 'coordenador'].includes(tipoFinal)) {
    return res.status(403).json({
      error: 'Coordenadores só podem criar Bibliotecários.'
    });
  }

  try {
    // Garantir username único por biblioteca
    const usernameExiste = await pool.query(
      'SELECT id FROM usuarios WHERE username = $1 AND biblioteca_id = $2',
      [username, biblioteca_id]
    );
    if (usernameExiste.rows.length > 0) {
      return res.status(400).json({ error: 'Username já cadastrado' });
    }

    // Garantir email único por biblioteca (se fornecido)
    if (email) {
      const emailExiste = await pool.query(
        'SELECT id FROM usuarios WHERE email = $1 AND biblioteca_id = $2',
        [email, biblioteca_id]
      );
      if (emailExiste.rows.length > 0) {
        return res.status(400).json({ error: 'Email já cadastrado' });
      }
    }

    // Validar membro_id (opcional)
    let membroIdFinal = null;

    if (membro_id !== undefined && membro_id !== null && String(membro_id).trim() !== '') {
      membroIdFinal = parseInt(membro_id, 10);
      if (Number.isNaN(membroIdFinal)) {
        return res.status(400).json({ error: 'membro_id inválido' });
      }

      const membro = await pool.query(
        'SELECT id FROM membros WHERE id = $1 AND biblioteca_id = $2',
        [membroIdFinal, biblioteca_id]
      );

      if (membro.rows.length === 0) {
        return res.status(400).json({ error: 'Membro não encontrado nesta biblioteca' });
      }

      // Evita 2 usuários pro mesmo membro (além do UNIQUE INDEX no banco)
      const jaVinculado = await pool.query(
        'SELECT id FROM usuarios WHERE membro_id = $1 AND biblioteca_id = $2',
        [membroIdFinal, biblioteca_id]
      );

      if (jaVinculado.rows.length > 0) {
        return res.status(400).json({ error: 'Este membro já possui um usuário vinculado' });
      }
    }

    // Hash da senha
    const senhaHash = await bcrypt.hash(senha, 10);

    // Criar usuário
    const result = await pool.query(
      `INSERT INTO usuarios (
        biblioteca_id, membro_id,
        nome, username, email, senha,
        tipo_usuario, ativo
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, true)
      RETURNING id, nome, username, email, tipo_usuario, tipo_usuario as tipo, ativo, membro_id`,
      [biblioteca_id, membroIdFinal, nome, username, email || null, senhaHash, tipoFinal]
    );

    res.status(201).json({
      message: 'Usuário criado com sucesso',
      usuario: result.rows[0]
    });
  } catch (error) {
    console.error('Erro ao criar usuário:', error);
    res.status(500).json({ error: 'Erro ao criar usuário', details: error.message });
  }
});

// PUT /api/usuarios/:id - Atualizar usuário (com vínculo opcional a membro)
router.put('/:id', async (req, res) => {
  const { id } = req.params;
  const biblioteca_id = req.usuario?.biblioteca_id || 1;
  const currentUserType = req.usuario?.tipo;

  const {
    nome,
    username,
    email,
    senha,
    tipo_usuario,
    membro_id,
    ativo
  } = req.body;

  try {
    // Verificar se usuário existe
    const usuarioExiste = await pool.query(
      'SELECT id, tipo_usuario, membro_id FROM usuarios WHERE id = $1 AND biblioteca_id = $2',
      [id, biblioteca_id]
    );

    if (usuarioExiste.rows.length === 0) {
      return res.status(404).json({ error: 'Usuário não encontrado' });
    }

    // Coordenador não pode editar tipo para Admin ou Coordenador
    const tiposValidos = ['admin', 'coordenador', 'bibliotecario'];
    const tipoFinal = tipo_usuario ? String(tipo_usuario).toLowerCase() : null;

    if (tipoFinal && !tiposValidos.includes(tipoFinal)) {
      return res.status(400).json({
        error: `tipo_usuario inválido. Use: ${tiposValidos.join(', ')}`
      });
    }

    if (currentUserType === 'coordenador' && tipoFinal && ['admin', 'coordenador'].includes(tipoFinal)) {
      return res.status(403).json({
        error: 'Coordenadores não podem criar ou editar Admins e Coordenadores'
      });
    }

    // username único por biblioteca
    if (username) {
      const usernameExiste = await pool.query(
        'SELECT id FROM usuarios WHERE username = $1 AND id != $2 AND biblioteca_id = $3',
        [username, id, biblioteca_id]
      );
      if (usernameExiste.rows.length > 0) {
        return res.status(400).json({ error: 'Username já cadastrado para outro usuário' });
      }
    }

    // email único por biblioteca
    if (email) {
      const emailExiste = await pool.query(
        'SELECT id FROM usuarios WHERE email = $1 AND id != $2 AND biblioteca_id = $3',
        [email, id, biblioteca_id]
      );
      if (emailExiste.rows.length > 0) {
        return res.status(400).json({ error: 'Email já cadastrado para outro usuário' });
      }
    }

    // Validar membro_id (opcional)
    let membroIdFinal = undefined; // undefined => não altera
    if (membro_id === null || membro_id === '') {
      membroIdFinal = null; // des-vincular
    } else if (membro_id !== undefined) {
      const parsed = parseInt(membro_id, 10);
      if (Number.isNaN(parsed)) {
        return res.status(400).json({ error: 'membro_id inválido' });
      }

      const membro = await pool.query(
        'SELECT id FROM membros WHERE id = $1 AND biblioteca_id = $2',
        [parsed, biblioteca_id]
      );
      if (membro.rows.length === 0) {
        return res.status(400).json({ error: 'Membro não encontrado nesta biblioteca' });
      }

      const jaVinculado = await pool.query(
        'SELECT id FROM usuarios WHERE membro_id = $1 AND id != $2 AND biblioteca_id = $3',
        [parsed, id, biblioteca_id]
      );
      if (jaVinculado.rows.length > 0) {
        return res.status(400).json({ error: 'Este membro já possui um usuário vinculado' });
      }

      membroIdFinal = parsed;
    }

    // Se senha foi fornecida, fazer hash
    let senhaHash = null;
    if (senha) {
      senhaHash = await bcrypt.hash(senha, 10);
    }

    // Montar UPDATE (sem timestamps)
    const updateWithSenha = `
      UPDATE usuarios SET
        nome = COALESCE($1, nome),
        username = COALESCE($2, username),
        email = $3,
        senha = $4,
        tipo_usuario = COALESCE($5, tipo_usuario),
        membro_id = $6,
        ativo = COALESCE($7, ativo)
      WHERE id = $8 AND biblioteca_id = $9
      RETURNING id, nome, username, email, tipo_usuario, tipo_usuario as tipo, ativo, membro_id
    `;

    const updateNoSenha = `
      UPDATE usuarios SET
        nome = COALESCE($1, nome),
        username = COALESCE($2, username),
        email = $3,
        tipo_usuario = COALESCE($4, tipo_usuario),
        membro_id = $5,
        ativo = COALESCE($6, ativo)
      WHERE id = $7 AND biblioteca_id = $8
      RETURNING id, nome, username, email, tipo_usuario, tipo_usuario as tipo, ativo, membro_id
    `;

    // Se membroIdFinal ficou undefined, mantém valor atual
    const membroAtual = usuarioExiste.rows[0].membro_id;
    const membroParaSalvar = (membroIdFinal === undefined) ? membroAtual : membroIdFinal;

    const result = senha
      ? await pool.query(updateWithSenha, [
          nome ?? null,
          username ?? null,
          email ?? null,
          senhaHash,
          tipoFinal,
          membroParaSalvar,
          ativo ?? null,
          id,
          biblioteca_id
        ])
      : await pool.query(updateNoSenha, [
          nome ?? null,
          username ?? null,
          email ?? null,
          tipoFinal,
          membroParaSalvar,
          ativo ?? null,
          id,
          biblioteca_id
        ]);

    res.json({
      message: 'Usuário atualizado com sucesso',
      usuario: result.rows[0]
    });
  } catch (error) {
    console.error('Erro ao atualizar usuário:', error);
    res.status(500).json({ error: 'Erro ao atualizar usuário', details: error.message });
  }
});

// DELETE /api/usuarios/:id - Desativar usuário (soft delete, sem timestamps)
router.delete('/:id', async (req, res) => {
  const { id } = req.params;
  const biblioteca_id = req.usuario?.biblioteca_id || 1;
  const currentUserId = req.usuario?.id;

  if (parseInt(id, 10) === currentUserId) {
    return res.status(400).json({ error: 'Você não pode desativar sua própria conta' });
  }

  try {
    const result = await pool.query(
      'UPDATE usuarios SET ativo = false WHERE id = $1 AND biblioteca_id = $2 RETURNING id, nome, ativo',
      [id, biblioteca_id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Usuário não encontrado' });
    }

    res.json({
      message: 'Usuário desativado com sucesso',
      usuario: result.rows[0]
    });
  } catch (error) {
    console.error('Erro ao desativar usuário:', error);
    res.status(500).json({ error: 'Erro ao desativar usuário' });
  }
});

// PUT /api/usuarios/:id/reativar - Reativar usuário (sem timestamps)
router.put('/:id/reativar', async (req, res) => {
  const { id } = req.params;
  const biblioteca_id = req.usuario?.biblioteca_id || 1;

  try {
    const result = await pool.query(
      'UPDATE usuarios SET ativo = true WHERE id = $1 AND biblioteca_id = $2 RETURNING id, nome, ativo',
      [id, biblioteca_id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Usuário não encontrado' });
    }

    res.json({
      message: 'Usuário reativado com sucesso',
      usuario: result.rows[0]
    });
  } catch (error) {
    console.error('Erro ao reativar usuário:', error);
    res.status(500).json({ error: 'Erro ao reativar usuário' });
  }
});

module.exports = router;

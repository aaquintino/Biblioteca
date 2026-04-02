const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const pool = require('../config/database');
const { sendMail } = require('../utils/mailer');

const router = express.Router();

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

function generateResetToken() {
  return crypto.randomBytes(32).toString('hex');
}

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function getFrontendBaseUrl(req) {
  return process.env.FRONTEND_URL || `${req.protocol}://localhost:3000`;
}

function getTokenExpiryDate() {
  const minutes = Number(process.env.PASSWORD_RESET_TOKEN_MINUTES || 60);
  const expiry = new Date();
  expiry.setMinutes(expiry.getMinutes() + minutes);
  return expiry;
}

function isStrongEnough(password) {
  return typeof password === 'string' && password.trim().length >= 6;
}

async function ensurePasswordResetTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS password_reset_tokens (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
      token_hash VARCHAR(64) NOT NULL UNIQUE,
      expires_at TIMESTAMP WITHOUT TIME ZONE NOT NULL,
      used_at TIMESTAMP WITHOUT TIME ZONE NULL,
      created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query('CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_user_id ON password_reset_tokens(user_id)');
  await pool.query('CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_expires_at ON password_reset_tokens(expires_at)');
}


router.post('/login', async (req, res) => {
  const { username, senha } = req.body;

  if (!username || !senha) {
    return res.status(400).json({ error: 'Username e senha são obrigatórios' });
  }

  try {
    const result = await pool.query(
      'SELECT * FROM usuarios WHERE username = $1 AND ativo = true',
      [username]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Usuário ou senha inválidos' });
    }

    const usuario = result.rows[0];
    const senhaValida = await bcrypt.compare(senha, usuario.senha);

    if (!senhaValida) {
      return res.status(401).json({ error: 'Usuário ou senha inválidos' });
    }

    const token = jwt.sign(
      {
        id: usuario.id,
        tipo: usuario.tipo_usuario,
        biblioteca_id: usuario.biblioteca_id
      },
      process.env.JWT_SECRET,
      { expiresIn: '8h' }
    );

    return res.json({
      success: true,
      token,
      usuario: {
        id: usuario.id,
        nome: usuario.nome,
        email: usuario.email,
        tipo: usuario.tipo_usuario,
        biblioteca_id: usuario.biblioteca_id
      }
    });
  } catch (error) {
    console.error('Erro no login:', error);
    return res.status(500).json({ error: 'Erro ao fazer login' });
  }
});

router.post('/esqueci-senha', async (req, res) => {
  const email = normalizeEmail(req.body?.email);

  if (!email) {
    return res.status(400).json({ error: 'Informe o e-mail cadastrado.' });
  }

  try {
    await ensurePasswordResetTable();

    const userResult = await pool.query(
      'SELECT id, nome, email, ativo FROM usuarios WHERE LOWER(email) = $1 LIMIT 1',
      [email]
    );

    const genericResponse = {
      success: true,
      message: 'Se existir um usuário ativo com este e-mail, enviaremos instruções para redefinir a senha.'
    };

    if (userResult.rows.length === 0 || !userResult.rows[0].ativo) {
      return res.json(genericResponse);
    }

    const usuario = userResult.rows[0];
    const rawToken = generateResetToken();
    const tokenHash = hashToken(rawToken);
    const expiresAt = getTokenExpiryDate();

    await pool.query('DELETE FROM password_reset_tokens WHERE user_id = $1', [usuario.id]);

    await pool.query(
      `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
       VALUES ($1, $2, $3)`,
      [usuario.id, tokenHash, expiresAt]
    );

    const resetLink = `${getFrontendBaseUrl(req).replace(/\/$/, '')}/redefinir-senha?token=${rawToken}`;
    const expiryMinutes = Number(process.env.PASSWORD_RESET_TOKEN_MINUTES || 60);

    const html = `
      <div style="font-family:Arial,sans-serif;line-height:1.6;color:#0f172a;max-width:620px;margin:0 auto;">
        <h2 style="color:#1B5E4E;">Recuperação de senha</h2>
        <p>Olá, ${usuario.nome || 'usuário'}.</p>
        <p>Recebemos um pedido para redefinir a senha da sua conta na <strong>Biblioteca IPB GV</strong>.</p>
        <p>
          <a href="${resetLink}" style="display:inline-block;background:#1B5E4E;color:#fff;text-decoration:none;padding:12px 18px;border-radius:8px;">
            Redefinir minha senha
          </a>
        </p>
        <p>Se preferir, copie e cole este link no navegador:</p>
        <p style="word-break:break-all;color:#334155;">${resetLink}</p>
        <p>Esse link expira em ${expiryMinutes} minuto(s).</p>
        <p>Se você não fez essa solicitação, ignore este e-mail.</p>
      </div>
    `;

    const text = [
      'Recuperação de senha - Biblioteca IPB GV',
      '',
      `Olá, ${usuario.nome || 'usuário'}.`,
      'Recebemos um pedido para redefinir sua senha.',
      `Acesse: ${resetLink}`,
      `Esse link expira em ${expiryMinutes} minuto(s).`,
      'Se você não fez essa solicitação, ignore este e-mail.'
    ].join('\n');

    try {
      await sendMail({
        to: usuario.email,
        subject: 'Recuperação de senha - Biblioteca IPB GV',
        html,
        text
      });
    } catch (mailError) {
      console.error('Erro ao enviar e-mail de recuperação:', mailError);

      if (mailError.code === 'SMTP_NOT_CONFIGURED' && process.env.NODE_ENV !== 'production') {
        return res.json({
          ...genericResponse,
          warning: 'SMTP não configurado. Link de teste gerado apenas para desenvolvimento.',
          reset_link_preview: resetLink
        });
      }

      return res.status(500).json({
        error: 'Não foi possível enviar o e-mail de recuperação. Verifique a configuração de e-mail do sistema.'
      });
    }

    return res.json(genericResponse);
  } catch (error) {
    console.error('Erro em esqueci-senha:', error);
    return res.status(500).json({
      error: 'Erro ao processar a recuperação de senha.',
      details: process.env.NODE_ENV === 'production' ? undefined : error.message
    });
  }
});

router.get('/validar-reset-token', async (req, res) => {
  const token = String(req.query?.token || '').trim();

  if (!token) {
    return res.status(400).json({ valid: false, error: 'Token não informado.' });
  }

  try {
    await ensurePasswordResetTable();

    const tokenHash = hashToken(token);
    const result = await pool.query(
      `SELECT prt.id, prt.expires_at, prt.used_at, u.id as user_id, u.email, u.nome
       FROM password_reset_tokens prt
       JOIN usuarios u ON u.id = prt.user_id
       WHERE prt.token_hash = $1
       LIMIT 1`,
      [tokenHash]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ valid: false, error: 'Token inválido.' });
    }

    const tokenRow = result.rows[0];

    if (tokenRow.used_at) {
      return res.status(400).json({ valid: false, error: 'Este link já foi utilizado.' });
    }

    if (new Date(tokenRow.expires_at) < new Date()) {
      return res.status(400).json({ valid: false, error: 'Este link expirou.' });
    }

    return res.json({
      valid: true,
      email: tokenRow.email,
      nome: tokenRow.nome
    });
  } catch (error) {
    console.error('Erro ao validar token de reset:', error);
    return res.status(500).json({
      valid: false,
      error: 'Erro ao validar token.',
      details: process.env.NODE_ENV === 'production' ? undefined : error.message
    });
  }
});

router.post('/redefinir-senha', async (req, res) => {
  const token = String(req.body?.token || '').trim();
  const senha = String(req.body?.senha || '');
  const confirmarSenha = String(req.body?.confirmarSenha || '');

  if (!token) {
    return res.status(400).json({ error: 'Token não informado.' });
  }

  if (!isStrongEnough(senha)) {
    return res.status(400).json({ error: 'A nova senha deve ter pelo menos 6 caracteres.' });
  }

  if (senha !== confirmarSenha) {
    return res.status(400).json({ error: 'A confirmação de senha não confere.' });
  }

  let started = false;

  try {
    await ensurePasswordResetTable();

    const tokenHash = hashToken(token);

    const result = await pool.query(
      `SELECT prt.id, prt.user_id, prt.expires_at, prt.used_at, u.ativo
       FROM password_reset_tokens prt
       JOIN usuarios u ON u.id = prt.user_id
       WHERE prt.token_hash = $1
       LIMIT 1`,
      [tokenHash]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Token inválido.' });
    }

    const tokenRow = result.rows[0];

    if (!tokenRow.ativo) {
      return res.status(400).json({ error: 'Usuário inativo. Não é possível redefinir a senha.' });
    }

    if (tokenRow.used_at) {
      return res.status(400).json({ error: 'Este link já foi utilizado.' });
    }

    if (new Date(tokenRow.expires_at) < new Date()) {
      return res.status(400).json({ error: 'Este link expirou.' });
    }

    const senhaHash = await bcrypt.hash(senha, 10);

    await pool.query('BEGIN');
    started = true;
    await pool.query('UPDATE usuarios SET senha = $1 WHERE id = $2', [senhaHash, tokenRow.user_id]);
    await pool.query('UPDATE password_reset_tokens SET used_at = NOW() WHERE id = $1', [tokenRow.id]);
    await pool.query('DELETE FROM password_reset_tokens WHERE user_id = $1 AND id != $2', [tokenRow.user_id, tokenRow.id]);
    await pool.query('COMMIT');

    return res.json({ success: true, message: 'Senha redefinida com sucesso.' });
  } catch (error) {
    if (started) {
      try { await pool.query('ROLLBACK'); } catch (_) {}
    }
    console.error('Erro ao redefinir senha:', error);
    return res.status(500).json({
      error: 'Erro ao redefinir senha.',
      details: process.env.NODE_ENV === 'production' ? undefined : error.message
    });
  }
});

module.exports = router;

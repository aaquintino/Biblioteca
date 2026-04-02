const express = require('express');
const pool = require('../config/database');
const {
  HOLD_DAYS,
  HORIZON_DAYS,
  addDays,
  canReserveDate,
  formatDate,
  getAvailabilityMap,
  getMembroBloqueio,
  toDateOnly
} = require('../utils/circulacao');

const router = express.Router();

const reservaSelect = `
  SELECT
    r.id,
    r.membro_id,
    r.livro_id,
    r.data_reserva,
    r.data_expiracao,
    r.status,
    r.observacoes,
    m.nome_completo AS membro_nome,
    m.telefone,
    m.celular,
    l.titulo AS livro_titulo,
    l.isbn,
    COALESCE(l.exemplares_disponiveis, 0) AS exemplares_disponiveis,
    COALESCE(aut.autores_nomes, '') AS autores_nomes,
    CASE
      WHEN r.status = 'ativa' AND r.data_expiracao < CURRENT_DATE THEN 'expirada'
      WHEN r.status = 'ativa' AND r.data_reserva > CURRENT_DATE THEN 'agendada'
      WHEN r.status = 'ativa' AND r.data_expiracao = CURRENT_DATE THEN 'expira_hoje'
      ELSE r.status
    END AS situacao
  FROM reservas r
  JOIN membros m ON m.id = r.membro_id
  JOIN livros l ON l.id = r.livro_id
  LEFT JOIN (
    SELECT la.livro_id, STRING_AGG(a.nome, ', ' ORDER BY a.nome) AS autores_nomes
      FROM livro_autores la
      JOIN autores a ON a.id = la.autor_id
     GROUP BY la.livro_id
  ) aut ON aut.livro_id = l.id
`;

router.get('/', async (req, res) => {
  try {
    const result = await pool.query(
      `${reservaSelect}
       WHERE m.biblioteca_id = $1
       ORDER BY r.data_reserva ASC, r.id ASC`,
      [req.usuario?.biblioteca_id || 1]
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Erro ao listar reservas:', error);
    res.status(500).json({ error: 'Erro ao listar reservas' });
  }
});

router.get('/ativas', async (req, res) => {
  try {
    const result = await pool.query(
      `${reservaSelect}
       WHERE m.biblioteca_id = $1 AND r.status = 'ativa'
       ORDER BY r.data_reserva ASC, r.id ASC`,
      [req.usuario?.biblioteca_id || 1]
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Erro ao listar reservas ativas:', error);
    res.status(500).json({ error: 'Erro ao listar reservas ativas' });
  }
});

router.get('/disponibilidade/:livroId', async (req, res) => {
  const biblioteca_id = req.usuario?.biblioteca_id || 1;
  try {
    const startDate = req.query.start_date ? toDateOnly(req.query.start_date) : new Date();
    const days = Math.max(30, parseInt(req.query.days || HORIZON_DAYS, 10));
    const availability = await getAvailabilityMap(pool, biblioteca_id, req.params.livroId, {
      startDate,
      days
    });

    res.json({
      livro_id: Number(req.params.livroId),
      total_exemplares: availability.totalExemplares,
      hold_days: HOLD_DAYS,
      proxima_data_disponivel: availability.nextAvailableDate,
      datas_bloqueadas: availability.blockedDates,
      datas_livres: availability.availableDates,
      disponibilidade: availability.days
    });
  } catch (error) {
    console.error('Erro ao calcular disponibilidade de reservas:', error);
    res.status(400).json({ error: error.message || 'Erro ao calcular disponibilidade' });
  }
});

router.post('/', async (req, res) => {
  const { membro_id, livro_id, data_reserva_desejada, observacoes } = req.body;
  const biblioteca_id = req.usuario?.biblioteca_id || 1;

  if (!membro_id || !livro_id || !data_reserva_desejada) {
    return res.status(400).json({ error: 'Membro, livro e data da reserva são obrigatórios' });
  }

  const client = await pool.connect();
  try {
    const membro = await client.query(
      'SELECT ativo FROM membros WHERE id = $1 AND biblioteca_id = $2',
      [membro_id, biblioteca_id]
    );

    if (membro.rows.length === 0 || !membro.rows[0].ativo) {
      return res.status(404).json({ error: 'Membro não encontrado ou inativo' });
    }

    const bloqueio = await getMembroBloqueio(client, biblioteca_id, membro_id);
    if (bloqueio.bloqueado) {
      return res.status(400).json({ error: `Membro bloqueado para novas reservas até ${formatDate(bloqueio.prazo_mais_proximo)}.` });
    }

    const livro = await client.query(
      'SELECT id FROM livros WHERE id = $1 AND biblioteca_id = $2',
      [livro_id, biblioteca_id]
    );

    if (livro.rows.length === 0) {
      return res.status(404).json({ error: 'Livro não encontrado' });
    }

    const reservaExiste = await client.query(
      `SELECT id FROM reservas
        WHERE membro_id = $1 AND livro_id = $2 AND status = 'ativa'`,
      [membro_id, livro_id]
    );

    if (reservaExiste.rows.length > 0) {
      return res.status(400).json({ error: 'Membro já possui reserva ativa para este livro' });
    }

    if (toDateOnly(data_reserva_desejada) < toDateOnly(new Date())) {
      return res.status(400).json({ error: 'A data da reserva não pode estar no passado.' });
    }

    const reserveCheck = await canReserveDate(client, biblioteca_id, livro_id, data_reserva_desejada);
    if (!reserveCheck.allowed) {
      const suggestion = reserveCheck.availability.nextAvailableDate;
      return res.status(400).json({
        error: suggestion
          ? `Esta data não está disponível. A primeira data livre é ${suggestion}.`
          : 'Não há data disponível no horizonte atual para esta reserva.',
        proxima_data_disponivel: suggestion,
        conflitos: reserveCheck.conflicts
      });
    }

    const dataDesejada = toDateOnly(data_reserva_desejada);
    const dataExpiracao = addDays(dataDesejada, HOLD_DAYS);

    const result = await client.query(
      `INSERT INTO reservas (membro_id, livro_id, data_reserva, data_expiracao, status, observacoes)
       VALUES ($1, $2, $3, $4, 'ativa', $5)
       RETURNING *`,
      [membro_id, livro_id, formatDate(dataDesejada), formatDate(dataExpiracao), observacoes || null]
    );

    res.status(201).json({
      message: 'Reserva criada com sucesso',
      reserva: result.rows[0],
      data_reserva: formatDate(dataDesejada),
      data_expiracao: formatDate(dataExpiracao)
    });
  } catch (error) {
    console.error('Erro ao criar reserva:', error);
    res.status(500).json({ error: error.message || 'Erro ao criar reserva' });
  } finally {
    client.release();
  }
});

router.put('/:id/cancelar', async (req, res) => {
  const { motivo } = req.body;

  try {
    const result = await pool.query(
      `UPDATE reservas
          SET status = 'cancelada',
              observacoes = COALESCE($1, observacoes)
        WHERE id = $2 AND status = 'ativa'
        RETURNING *`,
      [motivo || null, req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Reserva não encontrada ou já finalizada' });
    }

    res.json({ message: 'Reserva cancelada com sucesso', reserva: result.rows[0] });
  } catch (error) {
    console.error('Erro ao cancelar reserva:', error);
    res.status(500).json({ error: 'Erro ao cancelar reserva' });
  }
});

router.put('/:id/atender', async (req, res) => {
  try {
    const result = await pool.query(
      `UPDATE reservas
          SET status = 'atendida'
        WHERE id = $1 AND status = 'ativa'
        RETURNING *`,
      [req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Reserva não encontrada ou já finalizada' });
    }

    res.json({ message: 'Reserva atendida. Agora registre o empréstimo.', reserva: result.rows[0] });
  } catch (error) {
    console.error('Erro ao atender reserva:', error);
    res.status(500).json({ error: 'Erro ao atender reserva' });
  }
});

router.delete('/expiradas', async (req, res) => {
  try {
    const result = await pool.query(
      `UPDATE reservas
          SET status = 'expirada'
        WHERE status = 'ativa' AND data_expiracao < CURRENT_DATE
        RETURNING id`
    );

    res.json({
      message: `${result.rows.length} reservas expiradas foram atualizadas`,
      total: result.rows.length
    });
  } catch (error) {
    console.error('Erro ao limpar reservas expiradas:', error);
    res.status(500).json({ error: 'Erro ao limpar reservas expiradas' });
  }
});

module.exports = router;

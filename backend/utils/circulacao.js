const HOLD_DAYS = Math.max(1, parseInt(process.env.RESERVA_HOLD_DAYS || '2', 10));
const HORIZON_DAYS = Math.max(30, parseInt(process.env.RESERVA_HORIZON_DAYS || '90', 10));

const toDateOnly = (value = new Date()) => {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  d.setHours(0, 0, 0, 0);
  return d;
};

const formatDate = (value) => {
  const d = toDateOnly(value);
  if (!d) return null;
  return d.toISOString().slice(0, 10);
};

const addDays = (value, days) => {
  const d = toDateOnly(value);
  d.setDate(d.getDate() + days);
  return d;
};

const daterange = (start, end) => {
  const out = [];
  let cur = toDateOnly(start);
  const final = toDateOnly(end);
  while (cur <= final) {
    out.push(formatDate(cur));
    cur = addDays(cur, 1);
  }
  return out;
};

const getLivroTotalExemplares = async (client, bibliotecaId, livroId) => {
  const result = await client.query(
    `SELECT l.id,
            COALESCE(
              NULLIF(l.exemplares, 0),
              COUNT(ex.id) FILTER (WHERE COALESCE(ex.status, 'disponivel') NOT IN ('perdido','danificado','reposicao_pendente','indisponivel'))
            )::int AS total_exemplares
       FROM livros l
       LEFT JOIN exemplares ex ON ex.livro_id = l.id
      WHERE l.id = $1 AND l.biblioteca_id = $2
      GROUP BY l.id, l.exemplares`,
    [livroId, bibliotecaId]
  );

  if (result.rows.length === 0) {
    throw new Error('Livro não encontrado');
  }

  return Math.max(0, result.rows[0].total_exemplares || 0);
};

const getMembroBloqueio = async (client, bibliotecaId, membroId) => {
  const result = await client.query(
    `SELECT o.id,
            o.tipo_ocorrencia,
            o.prazo_reposicao,
            o.status_reposicao,
            l.titulo
       FROM ocorrencias_emprestimo o
       JOIN membros m ON m.id = o.membro_id
       LEFT JOIN livros l ON l.id = o.livro_id
      WHERE o.membro_id = $1
        AND m.biblioteca_id = $2
        AND o.status_reposicao = 'pendente'
      ORDER BY o.prazo_reposicao ASC`,
    [membroId, bibliotecaId]
  );

  if (result.rows.length === 0) {
    return { bloqueado: false, pendencias: [] };
  }

  return {
    bloqueado: true,
    pendencias: result.rows,
    prazo_mais_proximo: result.rows[0].prazo_reposicao,
    motivo: 'Reposição pendente por perda/dano'
  };
};

const getAvailabilityMap = async (
  client,
  bibliotecaId,
  livroId,
  {
    startDate = new Date(),
    days = HORIZON_DAYS,
    holdDays = HOLD_DAYS,
    excludeEmprestimoId = null,
    simulatedLoans = []
  } = {}
) => {
  const totalExemplares = await getLivroTotalExemplares(client, bibliotecaId, livroId);
  const start = toDateOnly(startDate);
  const end = addDays(start, days - 1);
  const today = toDateOnly(new Date());

  const emprestimosParams = [livroId, bibliotecaId];
  let emprestimosSql = `
    SELECT e.id, e.data_devolucao_prevista, e.status
      FROM emprestimos e
      JOIN exemplares ex ON ex.id = e.exemplar_id
      JOIN livros l ON l.id = ex.livro_id
     WHERE ex.livro_id = $1
       AND l.biblioteca_id = $2
       AND e.status = 'ativo'
  `;

  if (excludeEmprestimoId) {
    emprestimosParams.push(excludeEmprestimoId);
    emprestimosSql += ` AND e.id <> $3`;
  }

  const reservasResult = await client.query(
    `SELECT r.id, r.data_reserva, r.data_expiracao, r.status
       FROM reservas r
       JOIN livros l ON l.id = r.livro_id
      WHERE r.livro_id = $1
        AND l.biblioteca_id = $2
        AND r.status = 'ativa'`,
    [livroId, bibliotecaId]
  );

  const emprestimosResult = await client.query(emprestimosSql, emprestimosParams);

  const map = {};
  for (let i = 0; i < days; i += 1) {
    const date = formatDate(addDays(start, i));
    map[date] = { date, emprestimos: 0, reservas: 0, disponiveis: totalExemplares };
  }

  const occupyLoanRange = (dueDateRaw) => {
    const dueDate = toDateOnly(dueDateRaw) || end;
    const lastDate = dueDate < today ? end : (dueDate < end ? dueDate : end);
    for (const date of daterange(start, lastDate)) {
      if (map[date]) map[date].emprestimos += 1;
    }
  };

  emprestimosResult.rows.forEach((row) => occupyLoanRange(row.data_devolucao_prevista));

  simulatedLoans.forEach((loan) => {
    const loanStart = toDateOnly(loan.startDate || start);
    const loanEnd = toDateOnly(loan.endDate || end);
    const first = loanStart > start ? loanStart : start;
    const last = loanEnd < end ? loanEnd : end;
    for (const date of daterange(first, last)) {
      if (map[date]) map[date].emprestimos += 1;
    }
  });

  reservasResult.rows.forEach((row) => {
    const reserveStart = toDateOnly(row.data_reserva);
    const reserveEnd = toDateOnly(row.data_expiracao) || addDays(reserveStart, holdDays);
    const first = reserveStart > start ? reserveStart : start;
    const last = reserveEnd < end ? reserveEnd : end;
    for (const date of daterange(first, last)) {
      if (map[date]) map[date].reservas += 1;
    }
  });

  Object.values(map).forEach((entry) => {
    entry.disponiveis = totalExemplares - entry.emprestimos - entry.reservas;
  });

  const blockedDates = Object.values(map)
    .filter((entry) => entry.disponiveis <= 0)
    .map((entry) => entry.date);
  const availableDates = Object.values(map)
    .filter((entry) => entry.disponiveis > 0)
    .map((entry) => entry.date);

  return {
    totalExemplares,
    holdDays,
    startDate: formatDate(start),
    endDate: formatDate(end),
    nextAvailableDate: availableDates[0] || null,
    blockedDates,
    availableDates,
    days: Object.values(map)
  };
};

const canReserveDate = async (client, bibliotecaId, livroId, desiredDate) => {
  const date = toDateOnly(desiredDate);
  if (!date) throw new Error('Data de reserva inválida');

  const availability = await getAvailabilityMap(client, bibliotecaId, livroId, {
    startDate: date,
    days: HOLD_DAYS
  });

  const holdEnd = addDays(date, HOLD_DAYS);
  const neededDates = daterange(date, holdEnd);
  const conflicts = availability.days.filter((entry) => neededDates.includes(entry.date) && entry.disponiveis <= 0);

  return {
    allowed: conflicts.length === 0,
    conflicts,
    holdEnd: formatDate(holdEnd),
    availability
  };
};

const canCreateLoanForWindow = async (client, bibliotecaId, livroId, startDate, dueDate) => {
  const availability = await getAvailabilityMap(client, bibliotecaId, livroId, {
    startDate,
    days: Math.max(1, Math.ceil((toDateOnly(dueDate) - toDateOnly(startDate)) / 86400000) + 1)
  });

  const neededDates = daterange(startDate, dueDate);
  const conflicts = availability.days.filter((entry) => neededDates.includes(entry.date) && entry.disponiveis <= 0);
  return { allowed: conflicts.length === 0, conflicts, availability };
};

const canRenewLoan = async (client, bibliotecaId, emprestimoRow, extensionDays = 14) => {
  const currentDue = toDateOnly(emprestimoRow.data_devolucao_prevista || new Date());
  const extensionStart = addDays(currentDue, 1);
  const newDue = addDays(currentDue, extensionDays);

  const availability = await getAvailabilityMap(client, bibliotecaId, emprestimoRow.livro_id, {
    startDate: extensionStart,
    days: Math.max(1, Math.ceil((newDue - extensionStart) / 86400000) + 1),
    excludeEmprestimoId: emprestimoRow.id
  });

  const neededDates = daterange(extensionStart, newDue);
  const conflicts = availability.days.filter((entry) => neededDates.includes(entry.date) && entry.disponiveis <= 0);

  return {
    allowed: conflicts.length === 0,
    conflicts,
    newDue: formatDate(newDue),
    availability
  };
};

module.exports = {
  HOLD_DAYS,
  HORIZON_DAYS,
  addDays,
  canCreateLoanForWindow,
  canRenewLoan,
  canReserveDate,
  formatDate,
  getAvailabilityMap,
  getLivroTotalExemplares,
  getMembroBloqueio,
  toDateOnly
};

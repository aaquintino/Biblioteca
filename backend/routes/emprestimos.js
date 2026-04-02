const express = require('express');
const pool = require('../config/database');
const {
  addDays,
  canCreateLoanForWindow,
  canRenewLoan,
  formatDate,
  getMembroBloqueio,
  toDateOnly
} = require('../utils/circulacao');

const router = express.Router();

const emprestimoSelect = `
  SELECT
    e.id,
    e.biblioteca_id,
    e.membro_id,
    e.exemplar_id,
    e.data_emprestimo,
    e.dias_prazo,
    e.data_devolucao_prevista,
    e.data_devolucao_real,
    e.renovacoes,
    e.max_renovacoes,
    e.status,
    e.observacoes,
    m.nome_completo AS membro_nome,
    m.telefone,
    m.celular,
    m.professor_ebd,
    ex.codigo_exemplar,
    ex.numero_exemplar,
    l.id AS livro_id,
    l.titulo AS livro_titulo,
    l.isbn,
    COALESCE(aut.autores_nomes, '') AS autores_nomes,
    u.nome AS bibliotecario_nome,
    CASE
      WHEN e.status = 'ativo' AND e.data_devolucao_prevista < CURRENT_DATE THEN 'atrasado'
      WHEN e.status = 'ativo' AND e.data_devolucao_prevista = CURRENT_DATE THEN 'vence_hoje'
      WHEN e.status = 'ativo' THEN 'em_dia'
      ELSE e.status
    END AS situacao
  FROM emprestimos e
  JOIN membros m ON m.id = e.membro_id
  JOIN exemplares ex ON ex.id = e.exemplar_id
  JOIN livros l ON l.id = ex.livro_id
  LEFT JOIN (
    SELECT la.livro_id, STRING_AGG(a.nome, ', ' ORDER BY a.nome) AS autores_nomes
      FROM livro_autores la
      JOIN autores a ON a.id = la.autor_id
     GROUP BY la.livro_id
  ) aut ON aut.livro_id = l.id
  LEFT JOIN usuarios u ON u.id = COALESCE(e.bibliotecario_emprestimo_id, e.usuario_id)
`;

router.get('/', async (req, res) => {
  try {
    const result = await pool.query(
      `${emprestimoSelect}
       WHERE e.biblioteca_id = $1
       ORDER BY e.data_emprestimo DESC, e.id DESC`,
      [req.usuario?.biblioteca_id || 1]
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Erro ao listar empréstimos:', error);
    res.status(500).json({ error: 'Erro ao listar empréstimos' });
  }
});

router.get('/ativos', async (req, res) => {
  try {
    const result = await pool.query(
      `${emprestimoSelect}
       WHERE e.biblioteca_id = $1 AND e.status = 'ativo'
       ORDER BY e.data_devolucao_prevista ASC, e.id DESC`,
      [req.usuario?.biblioteca_id || 1]
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Erro ao listar empréstimos ativos:', error);
    res.status(500).json({ error: 'Erro ao listar empréstimos ativos' });
  }
});

router.post('/', async (req, res) => {
  const { membro_id, livro_id, observacoes } = req.body;
  const biblioteca_id = req.usuario?.biblioteca_id || 1;
  const usuario_id = req.usuario?.id;

  if (!membro_id || !livro_id) {
    return res.status(400).json({ error: 'Membro e livro são obrigatórios' });
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const membro = await client.query(
      `SELECT professor_ebd, ativo
         FROM membros
        WHERE id = $1 AND biblioteca_id = $2`,
      [membro_id, biblioteca_id]
    );

    if (membro.rows.length === 0 || !membro.rows[0].ativo) {
      throw new Error('Membro não encontrado ou inativo');
    }

    const bloqueio = await getMembroBloqueio(client, biblioteca_id, membro_id);
    if (bloqueio.bloqueado) {
      throw new Error(`Membro bloqueado para novos empréstimos. Regularize a reposição pendente até ${formatDate(bloqueio.prazo_mais_proximo)}.`);
    }

    const exemplar = await client.query(
      `SELECT ex.id, ex.livro_id, ex.codigo_exemplar, ex.numero_exemplar
         FROM exemplares ex
         JOIN livros l ON l.id = ex.livro_id
        WHERE ex.livro_id = $1
          AND l.biblioteca_id = $2
          AND ex.disponivel = true
          AND ex.status = 'disponivel'
        ORDER BY ex.numero_exemplar ASC
        LIMIT 1`,
      [livro_id, biblioteca_id]
    );

    if (exemplar.rows.length === 0) {
      throw new Error('Não há exemplar disponível para este livro');
    }

    const emprestimosAtivos = await client.query(
      `SELECT COUNT(*)::int AS total
         FROM emprestimos
        WHERE membro_id = $1 AND status = 'ativo'`,
      [membro_id]
    );

    const professorEbd = Boolean(membro.rows[0].professor_ebd);
    const limite = professorEbd ? 4 : 2;
    if (emprestimosAtivos.rows[0].total >= limite) {
      throw new Error(`Membro atingiu o limite de ${limite} livros emprestados`);
    }

    const dias = 14;
    const dataEmprestimo = toDateOnly(new Date());
    const dataDevolucaoPrevista = addDays(dataEmprestimo, dias);

    const conflitoJanela = await canCreateLoanForWindow(
      client,
      biblioteca_id,
      livro_id,
      dataEmprestimo,
      dataDevolucaoPrevista
    );

    if (!conflitoJanela.allowed) {
      throw new Error(`Não é possível emprestar este livro agora, pois a janela de 14 dias conflita com reservas/fila a partir de ${conflitoJanela.conflicts[0].date}.`);
    }

    const emprestimo = await client.query(
      `INSERT INTO emprestimos (
        biblioteca_id, membro_id, exemplar_id, usuario_id,
        bibliotecario_emprestimo_id, data_emprestimo, dias_prazo,
        data_devolucao_prevista, max_renovacoes, status, observacoes
      )
      VALUES ($1,$2,$3,$4,$5,CURRENT_DATE,$6,$7,$8,'ativo',$9)
      RETURNING *`,
      [
        biblioteca_id,
        membro_id,
        exemplar.rows[0].id,
        usuario_id,
        usuario_id,
        dias,
        dataDevolucaoPrevista,
        professorEbd ? 0 : 1,
        observacoes || null
      ]
    );

    await client.query(
      `UPDATE exemplares
          SET disponivel = false,
              status = 'emprestado',
              atualizado_em = CURRENT_TIMESTAMP
        WHERE id = $1`,
      [exemplar.rows[0].id]
    );

    await client.query(
      `UPDATE livros
          SET exemplares_disponiveis = GREATEST(COALESCE(exemplares_disponiveis, 0) - 1, 0)
        WHERE id = $1`,
      [livro_id]
    );

    await client.query('COMMIT');

    res.status(201).json({
      message: 'Empréstimo realizado com sucesso',
      emprestimo: emprestimo.rows[0],
      exemplar: exemplar.rows[0],
      data_devolucao_prevista: formatDate(dataDevolucaoPrevista)
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Erro ao criar empréstimo:', error);
    res.status(400).json({ error: error.message || 'Erro ao criar empréstimo' });
  } finally {
    client.release();
  }
});

router.put('/:id/devolver', async (req, res) => {
  const { observacoes } = req.body;
  const usuario_id = req.usuario?.id;
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const emprestimo = await client.query(
      `SELECT e.*, ex.livro_id
         FROM emprestimos e
         JOIN exemplares ex ON ex.id = e.exemplar_id
        WHERE e.id = $1 AND e.status = 'ativo'`,
      [req.params.id]
    );

    if (emprestimo.rows.length === 0) {
      throw new Error('Empréstimo não encontrado ou já devolvido');
    }

    const registro = emprestimo.rows[0];

    await client.query(
      `UPDATE emprestimos
          SET status = 'devolvido',
              data_devolucao_real = CURRENT_DATE,
              bibliotecario_devolucao_id = $1,
              observacoes = COALESCE($2, observacoes)
        WHERE id = $3`,
      [usuario_id, observacoes || null, req.params.id]
    );

    await client.query(
      `UPDATE exemplares
          SET disponivel = true,
              status = 'disponivel',
              atualizado_em = CURRENT_TIMESTAMP
        WHERE id = $1`,
      [registro.exemplar_id]
    );

    await client.query(
      `UPDATE livros
          SET exemplares_disponiveis = COALESCE(exemplares_disponiveis, 0) + 1
        WHERE id = $1`,
      [registro.livro_id]
    );

    await client.query('COMMIT');

    res.json({
      message: 'Devolução registrada com sucesso',
      data_devolucao_real: formatDate(new Date())
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Erro ao devolver livro:', error);
    res.status(400).json({ error: error.message || 'Erro ao devolver livro' });
  } finally {
    client.release();
  }
});

router.put('/:id/renovar', async (req, res) => {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const result = await client.query(
      `SELECT e.*, m.professor_ebd, ex.livro_id,
              COALESCE((SELECT COUNT(*) FROM renovacoes WHERE emprestimo_id = e.id), 0)::int AS total_renovacoes
         FROM emprestimos e
         JOIN membros m ON m.id = e.membro_id
         JOIN exemplares ex ON ex.id = e.exemplar_id
        WHERE e.id = $1 AND e.status = 'ativo'`,
      [req.params.id]
    );

    if (result.rows.length === 0) {
      throw new Error('Empréstimo não encontrado ou já devolvido');
    }

    const emprestimo = result.rows[0];

    if (emprestimo.professor_ebd) {
      throw new Error('Professores EBD não podem renovar empréstimos');
    }

    if (emprestimo.total_renovacoes >= 1 || (emprestimo.max_renovacoes ?? 1) <= emprestimo.total_renovacoes) {
      throw new Error('Empréstimo já foi renovado. Máximo de 1 renovação permitida');
    }

    const renewCheck = await canRenewLoan(client, req.usuario?.biblioteca_id || 1, emprestimo, 14);
    if (!renewCheck.allowed) {
      throw new Error(`Não é possível renovar: existem reservas/fila a partir de ${renewCheck.conflicts[0].date} e o livro deve ser devolvido.`);
    }

    await client.query(
      `UPDATE emprestimos
          SET data_devolucao_prevista = $1,
              renovacoes = COALESCE(renovacoes, 0) + 1
        WHERE id = $2`,
      [renewCheck.newDue, req.params.id]
    );

    await client.query(
      `INSERT INTO renovacoes (emprestimo_id, data_renovacao)
       VALUES ($1, CURRENT_DATE)`,
      [req.params.id]
    );

    await client.query('COMMIT');

    res.json({
      message: 'Empréstimo renovado com sucesso',
      nova_data_devolucao: renewCheck.newDue
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Erro ao renovar empréstimo:', error);
    res.status(400).json({ error: error.message || 'Erro ao renovar empréstimo' });
  } finally {
    client.release();
  }
});

router.post('/:id/ocorrencia', async (req, res) => {
  const { tipo_ocorrencia, descricao, observacoes } = req.body;
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    if (!['perda', 'dano'].includes(tipo_ocorrencia)) {
      throw new Error('Tipo de ocorrência inválido');
    }

    const emprestimoRes = await client.query(
      `SELECT e.*, ex.livro_id
         FROM emprestimos e
         JOIN exemplares ex ON ex.id = e.exemplar_id
        WHERE e.id = $1 AND e.status = 'ativo'`,
      [req.params.id]
    );

    if (emprestimoRes.rows.length === 0) {
      throw new Error('Empréstimo não encontrado ou já finalizado');
    }

    const emprestimo = emprestimoRes.rows[0];
    const prazoReposicao = addDays(new Date(), 30);
    const novoStatus = tipo_ocorrencia === 'perda' ? 'perdido' : 'danificado';
    const novoStatusExemplar = 'reposicao_pendente';

    await client.query(
      `UPDATE emprestimos
          SET status = $1,
              data_devolucao_real = CURRENT_DATE,
              observacoes = COALESCE($2, observacoes)
        WHERE id = $3`,
      [novoStatus, observacoes || descricao || null, req.params.id]
    );

    await client.query(
      `UPDATE exemplares
          SET disponivel = false,
              status = $1,
              atualizado_em = CURRENT_TIMESTAMP
        WHERE id = $2`,
      [novoStatusExemplar, emprestimo.exemplar_id]
    );

    await client.query(
      `UPDATE livros
          SET exemplares = GREATEST(COALESCE(exemplares, 0) - 1, 0)
        WHERE id = $1`,
      [emprestimo.livro_id]
    );

    const ocorrencia = await client.query(
      `INSERT INTO ocorrencias_emprestimo (
        emprestimo_id, membro_id, livro_id, exemplar_id,
        tipo_ocorrencia, descricao, prazo_reposicao, status_reposicao, observacoes
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,'pendente',$8)
      RETURNING *`,
      [
        emprestimo.id,
        emprestimo.membro_id,
        emprestimo.livro_id,
        emprestimo.exemplar_id,
        tipo_ocorrencia,
        descricao || null,
        formatDate(prazoReposicao),
        observacoes || null
      ]
    );

    await client.query('COMMIT');

    res.json({
      message: `Ocorrência de ${tipo_ocorrencia} registrada. O membro fica bloqueado para novos empréstimos e reservas até a reposição.`,
      ocorrencia: ocorrencia.rows[0]
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Erro ao registrar ocorrência:', error);
    res.status(400).json({ error: error.message || 'Erro ao registrar ocorrência' });
  } finally {
    client.release();
  }
});

module.exports = router;

const express = require('express');
const pool = require('../config/database');

const router = express.Router();

router.get('/', async (req, res) => {
  const biblioteca_id = req.usuario?.biblioteca_id || 1;

  try {
    const [livrosResult, membrosResult, emprestimosAtivosResult, emprestimosAtrasadosResult, reservasAtivasResult, livrosPopularesResult, autoresPopularesResult, devolucoesHojeResult] = await Promise.all([
      pool.query('SELECT COUNT(*)::int AS total FROM livros WHERE biblioteca_id = $1', [biblioteca_id]),
      pool.query('SELECT COUNT(*)::int AS total FROM membros WHERE biblioteca_id = $1 AND ativo = true', [biblioteca_id]),
      pool.query(`SELECT COUNT(*)::int AS total
                    FROM emprestimos e
                    WHERE e.biblioteca_id = $1 AND e.status = 'ativo'`, [biblioteca_id]),
      pool.query(`SELECT COUNT(*)::int AS total
                    FROM emprestimos e
                   WHERE e.biblioteca_id = $1
                     AND e.status = 'ativo'
                     AND e.data_devolucao_prevista < CURRENT_DATE`, [biblioteca_id]),
      pool.query(`SELECT COUNT(*)::int AS total
                    FROM reservas r
                    JOIN membros m ON m.id = r.membro_id
                   WHERE m.biblioteca_id = $1 AND r.status = 'ativa'`, [biblioteca_id]),
      pool.query(`SELECT
                    l.id,
                    l.titulo,
                    l.capa_url,
                    COUNT(e.id)::int AS total_emprestimos,
                    COALESCE(aut.autores_nomes, '') AS autores_nomes
                  FROM livros l
                  LEFT JOIN exemplares ex ON ex.livro_id = l.id
                  LEFT JOIN emprestimos e ON e.exemplar_id = ex.id
                  LEFT JOIN (
                    SELECT la.livro_id, STRING_AGG(a.nome, ', ' ORDER BY a.nome) AS autores_nomes
                      FROM livro_autores la
                      JOIN autores a ON a.id = la.autor_id
                     GROUP BY la.livro_id
                  ) aut ON aut.livro_id = l.id
                  WHERE l.biblioteca_id = $1
                  GROUP BY l.id, l.titulo, l.capa_url, aut.autores_nomes
                  ORDER BY total_emprestimos DESC, l.titulo ASC
                  LIMIT 8`, [biblioteca_id]),
      pool.query(`SELECT
                    a.id,
                    a.nome,
                    COUNT(e.id)::int AS total_emprestimos,
                    COUNT(DISTINCT l.id)::int AS total_titulos
                  FROM autores a
                  JOIN livro_autores la ON la.autor_id = a.id
                  JOIN livros l ON l.id = la.livro_id
                  LEFT JOIN exemplares ex ON ex.livro_id = l.id
                  LEFT JOIN emprestimos e ON e.exemplar_id = ex.id
                  WHERE l.biblioteca_id = $1
                  GROUP BY a.id, a.nome
                  HAVING COUNT(e.id) > 0
                  ORDER BY total_emprestimos DESC, a.nome ASC
                  LIMIT 8`, [biblioteca_id]),
      pool.query(`SELECT
                    e.id,
                    e.data_devolucao_prevista,
                    m.nome_completo AS membro_nome,
                    l.titulo AS livro_titulo,
                    ex.codigo_exemplar
                  FROM emprestimos e
                  JOIN membros m ON m.id = e.membro_id
                  JOIN exemplares ex ON ex.id = e.exemplar_id
                  JOIN livros l ON l.id = ex.livro_id
                  WHERE e.biblioteca_id = $1
                    AND e.status = 'ativo'
                    AND DATE(e.data_devolucao_prevista) = CURRENT_DATE
                  ORDER BY e.data_devolucao_prevista ASC, e.id ASC`, [biblioteca_id])
    ]);

    res.json({
      totais: {
        livros: livrosResult.rows[0].total,
        membros: membrosResult.rows[0].total,
        emprestimos_ativos: emprestimosAtivosResult.rows[0].total,
        emprestimos_atrasados: emprestimosAtrasadosResult.rows[0].total,
        reservas_ativas: reservasAtivasResult.rows[0].total
      },
      livros_populares: livrosPopularesResult.rows,
      autores_populares: autoresPopularesResult.rows,
      devolucoes_hoje: devolucoesHojeResult.rows
    });
  } catch (error) {
    console.error('Erro ao buscar estatísticas:', error);
    res.status(500).json({ error: 'Erro ao buscar estatísticas do dashboard' });
  }
});

router.get('/alertas', async (req, res) => {
  const biblioteca_id = req.usuario?.biblioteca_id || 1;

  try {
    const [venceHojeResult, atrasadosResult, reservasExpirandoResult] = await Promise.all([
      pool.query(`SELECT COUNT(*)::int AS total
                    FROM emprestimos
                   WHERE biblioteca_id = $1
                     AND status = 'ativo'
                     AND DATE(data_devolucao_prevista) = CURRENT_DATE`, [biblioteca_id]),
      pool.query(`SELECT COUNT(*)::int AS total
                    FROM emprestimos
                   WHERE biblioteca_id = $1
                     AND status = 'ativo'
                     AND data_devolucao_prevista < CURRENT_DATE`, [biblioteca_id]),
      pool.query(`SELECT COUNT(*)::int AS total
                    FROM reservas r
                    JOIN membros m ON m.id = r.membro_id
                   WHERE m.biblioteca_id = $1
                     AND r.status = 'ativa'
                     AND r.data_expiracao <= CURRENT_DATE + INTERVAL '2 days'`, [biblioteca_id])
    ]);

    res.json({
      vence_hoje: venceHojeResult.rows[0].total,
      atrasados: atrasadosResult.rows[0].total,
      reservas_expirando: reservasExpirandoResult.rows[0].total
    });
  } catch (error) {
    console.error('Erro ao buscar alertas:', error);
    res.status(500).json({ error: 'Erro ao buscar alertas' });
  }
});

module.exports = router;

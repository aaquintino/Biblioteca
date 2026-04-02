import React, { useEffect, useState } from 'react';
import api from '../services/api';

const Dashboard = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState(null);

  useEffect(() => {
    const fetchDashboard = async () => {
      try {
        const response = await api.get('/dashboard');
        setData(response.data);
      } catch (error) {
        console.error('Erro ao carregar dashboard:', error);
        setErro('Não foi possível carregar o dashboard. Verifique sua conexão e tente novamente.');
      } finally {
        setLoading(false);
      }
    };

    fetchDashboard();
  }, []);

  if (loading) {
    return <div style={styles.page}><p style={styles.empty}>Carregando dashboard...</p></div>;
  }

  if (erro) {
    return (
      <div style={styles.page}>
        <div style={styles.errorBox}>
          <strong>Erro ao carregar dashboard</strong>
          <p style={{ margin: '8px 0 0' }}>{erro}</p>
          <button onClick={() => window.location.reload()} style={styles.retryBtn}>
            Tentar novamente
          </button>
        </div>
      </div>
    );
  }

  const totais = data?.totais || {};
  const livrosPopulares = data?.livros_populares || [];
  const autoresPopulares = data?.autores_populares || [];
  const devolucoesHoje = data?.devolucoes_hoje || [];

  return (
    <div style={styles.page}>
      <h1 style={styles.title}>Dashboard</h1>

      <div style={styles.gridCards}>
        <MetricCard title="Membros" value={totais.membros ?? 0} label="Total de membros ativos" />
        <MetricCard title="Livros" value={totais.livros ?? 0} label="Títulos cadastrados" />
        <MetricCard title="Empréstimos ativos" value={totais.emprestimos_ativos ?? 0} label="Em circulação" />
        <MetricCard title="Reservas" value={totais.reservas_ativas ?? 0} label="Aguardando exemplar" />
        <MetricCard title="Atrasados" value={totais.emprestimos_atrasados ?? 0} label="Precisam de atenção" />
      </div>

      <div style={styles.gridSections}>
        <section style={styles.card}>
          <h2 style={styles.sectionTitle}>Livros mais emprestados</h2>
          {livrosPopulares.length === 0 ? <p style={styles.empty}>Sem dados ainda.</p> : livrosPopulares.map((livro) => (
            <div key={livro.id} style={styles.listItem}>
              <div>
                <strong>{livro.titulo}</strong>
                <div style={styles.meta}>{livro.autores_nomes || 'Sem autores vinculados'}</div>
              </div>
              <span style={styles.countBadge}>{livro.total_emprestimos}</span>
            </div>
          ))}
        </section>

        <section style={styles.card}>
          <h2 style={styles.sectionTitle}>Autores em destaque</h2>
          {autoresPopulares.length === 0 ? <p style={styles.empty}>Sem dados ainda.</p> : autoresPopulares.map((autor) => (
            <div key={autor.id} style={styles.listItem}>
              <div>
                <strong>{autor.nome}</strong>
                <div style={styles.meta}>{autor.total_titulos} título(s) no acervo</div>
              </div>
              <span style={styles.countBadge}>{autor.total_emprestimos}</span>
            </div>
          ))}
        </section>
      </div>

      <section style={styles.card}>
        <h2 style={styles.sectionTitle}>Devoluções previstas para hoje</h2>
        {devolucoesHoje.length === 0 ? <p style={styles.empty}>Nenhuma devolução prevista para hoje.</p> : (
          <div style={styles.tableWrap}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>Membro</th>
                  <th style={styles.th}>Livro</th>
                  <th style={styles.th}>Exemplar</th>
                  <th style={styles.th}>Data</th>
                </tr>
              </thead>
              <tbody>
                {devolucoesHoje.map((item) => (
                  <tr key={item.id}>
                    <td style={styles.td}>{item.membro_nome}</td>
                    <td style={styles.td}>{item.livro_titulo}</td>
                    <td style={styles.td}>{item.codigo_exemplar}</td>
                    <td style={styles.td}>{new Date(item.data_devolucao_prevista).toLocaleDateString('pt-BR')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};

const MetricCard = ({ title, value, label }) => (
  <div style={styles.metricCard}>
    <h3 style={styles.metricTitle}>{title}</h3>
    <p style={styles.metricValue}>{value}</p>
    <p style={styles.metricLabel}>{label}</p>
  </div>
);

const styles = {
  page: { padding: '24px', maxWidth: '1400px', margin: '0 auto' },
  errorBox: { background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '12px', padding: '24px', color: '#991b1b', maxWidth: '500px', margin: '48px auto' },
  retryBtn: { marginTop: '16px', padding: '8px 20px', background: '#1B5E4E', color: '#fff', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 600 },
  title: { fontSize: '28px', color: '#1B5E4E', marginBottom: '24px' },
  gridCards: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '18px', marginBottom: '24px' },
  metricCard: { background: 'white', padding: '24px', borderRadius: '14px', boxShadow: '0 1px 3px rgba(0,0,0,0.08)' },
  metricTitle: { fontSize: '14px', color: '#64748b', marginBottom: '10px', fontWeight: '600' },
  metricValue: { fontSize: '32px', fontWeight: '700', color: '#1B5E4E', marginBottom: '4px' },
  metricLabel: { fontSize: '13px', color: '#94a3b8' },
  gridSections: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '18px', marginBottom: '24px' },
  card: { background: 'white', padding: '22px', borderRadius: '14px', boxShadow: '0 1px 3px rgba(0,0,0,0.08)' },
  sectionTitle: { color: '#1B5E4E', fontSize: '18px', marginBottom: '14px' },
  empty: { color: '#94a3b8' },
  listItem: { display: 'flex', justifyContent: 'space-between', gap: '16px', alignItems: 'center', padding: '12px 0', borderBottom: '1px solid #f1f5f9' },
  meta: { fontSize: '13px', color: '#64748b', marginTop: '4px' },
  countBadge: { background: '#ecfdf5', color: '#047857', borderRadius: '999px', padding: '6px 10px', fontWeight: 700, minWidth: '44px', textAlign: 'center' },
  tableWrap: { overflowX: 'auto' },
  table: { width: '100%', borderCollapse: 'collapse' },
  th: { textAlign: 'left', padding: '10px', borderBottom: '1px solid #e2e8f0', color: '#64748b', fontSize: '13px' },
  td: { padding: '10px', borderBottom: '1px solid #f1f5f9', color: '#334155' }
};

export default Dashboard;

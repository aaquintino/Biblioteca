import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

const emptyForm = { membro_id: '', livro_id: '', data_reserva_desejada: '', observacoes: '' };
const monthNames = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const weekdayLabels = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

const toDateInput = (value) => {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
};

const formatDateBR = (value) => {
  if (!value) return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('pt-BR');
};

const AvailabilityCalendar = ({ availabilityData, selectedDate, onSelect }) => {
  const blocked = useMemo(() => new Set(availabilityData?.datas_bloqueadas || []), [availabilityData]);
  const free = useMemo(() => new Set(availabilityData?.datas_livres || []), [availabilityData]);
  const start = availabilityData?.disponibilidade?.[0]?.date ? new Date(availabilityData.disponibilidade[0].date) : new Date();
  const months = [];
  const firstMonth = new Date(start.getFullYear(), start.getMonth(), 1);

  for (let i = 0; i < 2; i += 1) {
    months.push(new Date(firstMonth.getFullYear(), firstMonth.getMonth() + i, 1));
  }

  const renderMonth = (monthDate) => {
    const year = monthDate.getFullYear();
    const month = monthDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const prefix = firstDay.getDay();
    const days = [];

    for (let i = 0; i < prefix; i += 1) days.push(null);
    for (let day = 1; day <= lastDay.getDate(); day += 1) {
      const current = new Date(year, month, day);
      const iso = toDateInput(current);
      const isFree = free.has(iso);
      const isBlocked = blocked.has(iso) || !isFree;
      const isSelected = selectedDate === iso;
      days.push(
        <button
          key={iso}
          type="button"
          disabled={isBlocked}
          onClick={() => onSelect(iso)}
          style={{
            ...styles.calendarDay,
            ...(isBlocked ? styles.calendarDayBlocked : {}),
            ...(isSelected ? styles.calendarDaySelected : {}),
            ...(isFree && !isSelected ? styles.calendarDayFree : {})
          }}
          title={isBlocked ? 'Data indisponível' : 'Selecionar data'}
        >
          {day}
        </button>
      );
    }

    return (
      <div key={`${year}-${month}`} style={styles.calendarMonth}>
        <div style={styles.calendarMonthTitle}>{monthNames[month]} {year}</div>
        <div style={styles.calendarGrid}>
          {weekdayLabels.map((label, idx) => <div key={`${label}-${idx}`} style={styles.calendarWeekday}>{label}</div>)}
          {days}
        </div>
      </div>
    );
  };

  return <div style={styles.calendarWrapper}>{months.map(renderMonth)}</div>;
};

const Emprestimos = () => {
  const [tab, setTab] = useState('emprestimos');
  const [emprestimos, setEmprestimos] = useState([]);
  const [reservas, setReservas] = useState([]);
  const [ocorrencias, setOcorrencias] = useState([]);
  const [todosMembros, setTodosMembros] = useState([]);
  const [todosLivros, setTodosLivros] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [modalType, setModalType] = useState('emprestimo');
  const [searchMembro, setSearchMembro] = useState('');
  const [searchLivro, setSearchLivro] = useState('');
  const [formData, setFormData] = useState(emptyForm);
  const [availabilityData, setAvailabilityData] = useState(null);
  const [availabilityLoading, setAvailabilityLoading] = useState(false);

  const { user } = useAuth();
  const userType = user?.tipo || user?.tipo_usuario;
  const canEdit = ['admin', 'coordenador', 'bibliotecario'].includes(userType);

  useEffect(() => {
    if (!showModal) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = originalOverflow; };
  }, [showModal]);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const [membrosRes, livrosRes, emprestimosRes, reservasRes, ocorrenciasRes] = await Promise.all([
        api.get('/membros'),
        api.get('/livros'),
        api.get('/emprestimos'),
        api.get('/reservas'),
        api.get('/ocorrencias')
      ]);
      setTodosMembros(membrosRes.data || []);
      setTodosLivros(livrosRes.data || []);
      setEmprestimos(emprestimosRes.data || []);
      setReservas(reservasRes.data || []);
      setOcorrencias(ocorrenciasRes.data || []);
    } catch (error) {
      console.error('Erro ao buscar dados:', error);
      alert('Erro ao carregar empréstimos, reservas e ocorrências.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  useEffect(() => {
    const fetchAvailability = async () => {
      if (!showModal || modalType !== 'reserva' || !formData.livro_id) {
        setAvailabilityData(null);
        return;
      }
      try {
        setAvailabilityLoading(true);
        const response = await api.get(`/reservas/disponibilidade/${formData.livro_id}`);
        setAvailabilityData(response.data);
        if (!formData.data_reserva_desejada && response.data?.proxima_data_disponivel) {
          setFormData((prev) => ({ ...prev, data_reserva_desejada: response.data.proxima_data_disponivel }));
        }
      } catch (error) {
        console.error('Erro ao carregar disponibilidade:', error);
        setAvailabilityData(null);
      } finally {
        setAvailabilityLoading(false);
      }
    };
    fetchAvailability();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showModal, modalType, formData.livro_id, formData.data_reserva_desejada]);

  const membrosFiltrados = useMemo(() => {
    const termo = searchMembro.trim().toLowerCase();
    if (!termo) return todosMembros;
    return todosMembros.filter((m) => (m.nome_completo || '').toLowerCase().includes(termo));
  }, [searchMembro, todosMembros]);

  const livrosFiltrados = useMemo(() => {
    const termo = searchLivro.trim().toLowerCase();
    let base = todosLivros;
    if (modalType === 'emprestimo') base = base.filter((livro) => Number(livro.exemplares_disponiveis || 0) > 0);
    if (!termo) return base;
    return base.filter((livro) => (livro.titulo || '').toLowerCase().includes(termo));
  }, [searchLivro, todosLivros, modalType]);

  const openModal = (type) => {
    setModalType(type);
    setFormData(emptyForm);
    setAvailabilityData(null);
    setSearchMembro('');
    setSearchLivro('');
    setShowModal(true);
  };

  const closeModal = () => {
    setFormData(emptyForm);
    setAvailabilityData(null);
    setSearchMembro('');
    setSearchLivro('');
    setShowModal(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const endpoint = modalType === 'emprestimo' ? '/emprestimos' : '/reservas';
      await api.post(endpoint, formData);
      await fetchData();
      closeModal();
      alert(`${modalType === 'emprestimo' ? 'Empréstimo' : 'Reserva'} criado(a) com sucesso!`);
    } catch (error) {
      alert(error.response?.data?.error || 'Erro ao salvar');
    }
  };

  const handleDevolver = async (id) => {
    try {
      await api.put(`/emprestimos/${id}/devolver`, {});
      await fetchData();
    } catch (error) {
      alert(error.response?.data?.error || 'Erro ao devolver livro');
    }
  };

  const handleRenovar = async (id) => {
    try {
      await api.put(`/emprestimos/${id}/renovar`, {});
      await fetchData();
    } catch (error) {
      alert(error.response?.data?.error || 'Erro ao renovar empréstimo');
    }
  };

  const handleOcorrencia = async (id, tipo) => {
    const descricao = window.prompt(`Descreva a ocorrência de ${tipo}:`, '');
    if (descricao === null) return;
    try {
      await api.post(`/emprestimos/${id}/ocorrencia`, { tipo_ocorrencia: tipo, descricao });
      await fetchData();
    } catch (error) {
      alert(error.response?.data?.error || `Erro ao registrar ${tipo}`);
    }
  };

  const handleConcluirOcorrencia = async (id) => {
    const status = window.confirm('Clique em OK para marcar como reposto. Cancelar marcará como substituído.') ? 'reposto' : 'substituido';
    try {
      await api.put(`/ocorrencias/${id}/concluir`, { status_reposicao: status });
      await fetchData();
    } catch (error) {
      alert(error.response?.data?.error || 'Erro ao concluir reposição');
    }
  };

  const handleCancelarReserva = async (id) => {
    try {
      await api.put(`/reservas/${id}/cancelar`, {});
      await fetchData();
    } catch (error) {
      alert(error.response?.data?.error || 'Erro ao cancelar reserva');
    }
  };

  return (
    <div style={styles.page}>
      <div style={styles.header}>
        <div>
          <h1 style={styles.title}>Empréstimos e Reservas</h1>
          <p style={styles.subtitle}>Controle de circulação do acervo</p>
        </div>

        {canEdit && (
          <div style={styles.btnGroup}>
            <button onClick={() => openModal('emprestimo')} style={styles.btnPrimary}>Novo Empréstimo</button>
            <button onClick={() => openModal('reserva')} style={styles.btnSecondary}>Nova Reserva</button>
          </div>
        )}
      </div>

      <div style={styles.tabs}>
        <button onClick={() => setTab('emprestimos')} style={{ ...styles.tab, ...(tab === 'emprestimos' ? styles.tabActive : {}) }}>Empréstimos</button>
        <button onClick={() => setTab('reservas')} style={{ ...styles.tab, ...(tab === 'reservas' ? styles.tabActive : {}) }}>Reservas</button>
        <button onClick={() => setTab('ocorrencias')} style={{ ...styles.tab, ...(tab === 'ocorrencias' ? styles.tabActive : {}) }}>Ocorrências</button>
      </div>

      {loading ? <div style={styles.loading}>Carregando...</div> : null}

      {!loading && tab === 'emprestimos' && (
        <div style={styles.tableContainer}>
          <table style={styles.table}>
            <thead>
              <tr>
                <th style={styles.th}>Membro</th>
                <th style={styles.th}>Livro</th>
                <th style={styles.th}>Exemplar</th>
                <th style={styles.th}>Autores</th>
                <th style={styles.th}>Vencimento</th>
                <th style={styles.th}>Situação</th>
                {canEdit && <th style={styles.th}>Ações</th>}
              </tr>
            </thead>
            <tbody>
              {emprestimos.length === 0 ? (
                <tr><td colSpan={canEdit ? 7 : 6} style={styles.emptyState}>Nenhum empréstimo encontrado</td></tr>
              ) : emprestimos.map((item) => (
                <tr key={item.id} style={styles.tr}>
                  <td style={styles.td}><strong>{item.membro_nome}</strong></td>
                  <td style={styles.td}>{item.livro_titulo}</td>
                  <td style={styles.td}>{item.codigo_exemplar} · #{item.numero_exemplar}</td>
                  <td style={styles.td}>{item.autores_nomes || '-'}</td>
                  <td style={styles.td}>{formatDateBR(item.data_devolucao_prevista)}</td>
                  <td style={styles.td}><span style={{ ...styles.badge, ...(item.situacao === 'atrasado' ? styles.badgeDanger : item.situacao === 'vence_hoje' ? styles.badgeWarning : item.status !== 'ativo' ? styles.badgeNeutral : styles.badgeSuccess) }}>{item.situacao}</span></td>
                  {canEdit && (
                    <td style={styles.td}>
                      {item.status === 'ativo' && (
                        <div style={styles.actionsInline}>
                          <button style={styles.btnMini} onClick={() => handleRenovar(item.id)}>Renovar</button>
                          <button style={{ ...styles.btnMini, ...styles.btnMiniGreen }} onClick={() => handleDevolver(item.id)}>Devolver</button>
                          <button style={{ ...styles.btnMini, ...styles.btnMiniWarn }} onClick={() => handleOcorrencia(item.id, 'dano')}>Registrar dano</button>
                          <button style={{ ...styles.btnMini, ...styles.btnMiniDanger }} onClick={() => handleOcorrencia(item.id, 'perda')}>Registrar perda</button>
                        </div>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!loading && tab === 'reservas' && (
        <div style={styles.tableContainer}>
          <table style={styles.table}>
            <thead>
              <tr>
                <th style={styles.th}>Membro</th>
                <th style={styles.th}>Livro</th>
                <th style={styles.th}>Autores</th>
                <th style={styles.th}>Data desejada</th>
                <th style={styles.th}>Expira em</th>
                <th style={styles.th}>Situação</th>
                {canEdit && <th style={styles.th}>Ações</th>}
              </tr>
            </thead>
            <tbody>
              {reservas.length === 0 ? (
                <tr><td colSpan={canEdit ? 7 : 6} style={styles.emptyState}>Nenhuma reserva encontrada</td></tr>
              ) : reservas.map((item) => (
                <tr key={item.id} style={styles.tr}>
                  <td style={styles.td}><strong>{item.membro_nome}</strong></td>
                  <td style={styles.td}>{item.livro_titulo}</td>
                  <td style={styles.td}>{item.autores_nomes || '-'}</td>
                  <td style={styles.td}>{formatDateBR(item.data_reserva)}</td>
                  <td style={styles.td}>{formatDateBR(item.data_expiracao)}</td>
                  <td style={styles.td}><span style={{ ...styles.badge, ...(item.situacao === 'expirada' ? styles.badgeDanger : item.situacao === 'expira_hoje' ? styles.badgeWarning : item.situacao === 'agendada' ? styles.badgeNeutral : styles.badgeSuccess) }}>{item.situacao}</span></td>
                  {canEdit && (
                    <td style={styles.td}>
                      {item.status === 'ativa' && <button style={styles.btnMini} onClick={() => handleCancelarReserva(item.id)}>Cancelar</button>}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!loading && tab === 'ocorrencias' && (
        <div style={styles.tableContainer}>
          <table style={styles.table}>
            <thead>
              <tr>
                <th style={styles.th}>Membro</th>
                <th style={styles.th}>Livro</th>
                <th style={styles.th}>Tipo</th>
                <th style={styles.th}>Prazo reposição</th>
                <th style={styles.th}>Situação</th>
                {canEdit && <th style={styles.th}>Ações</th>}
              </tr>
            </thead>
            <tbody>
              {ocorrencias.length === 0 ? (
                <tr><td colSpan={canEdit ? 6 : 5} style={styles.emptyState}>Nenhuma ocorrência encontrada</td></tr>
              ) : ocorrencias.map((item) => (
                <tr key={item.id} style={styles.tr}>
                  <td style={styles.td}><strong>{item.membro_nome}</strong></td>
                  <td style={styles.td}>{item.livro_titulo}</td>
                  <td style={{ ...styles.td, textTransform: 'capitalize' }}>{item.tipo_ocorrencia}</td>
                  <td style={styles.td}>{formatDateBR(item.prazo_reposicao)}</td>
                  <td style={styles.td}><span style={{ ...styles.badge, ...(item.situacao === 'vencida' ? styles.badgeDanger : item.status_reposicao === 'pendente' ? styles.badgeWarning : styles.badgeSuccess) }}>{item.situacao}</span></td>
                  {canEdit && (
                    <td style={styles.td}>
                      {item.status_reposicao === 'pendente' && <button style={styles.btnMini} onClick={() => handleConcluirOcorrencia(item.id)}>Concluir reposição</button>}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showModal && (
        <div style={styles.modal} onClick={(e) => e.target === e.currentTarget && closeModal()}>
          <div style={styles.modalContent}>
            <div style={styles.modalHeader}>
              <h2>{modalType === 'emprestimo' ? 'Novo Empréstimo' : 'Nova Reserva'}</h2>
              <button onClick={closeModal} style={styles.btnClose}>×</button>
            </div>

            <form onSubmit={handleSubmit} style={styles.form}>
              <div style={styles.inputGroup}>
                <label style={styles.label}>Membro *</label>
                <input type="text" placeholder="Digite o nome do membro..." value={searchMembro} onChange={(e) => setSearchMembro(e.target.value)} style={styles.searchInput} />
                <select value={formData.membro_id} onChange={(e) => setFormData({ ...formData, membro_id: e.target.value })} required style={styles.input} size="6">
                  <option value="">Selecione um membro</option>
                  {membrosFiltrados.map((m) => <option key={m.id} value={m.id}>{m.nome_completo}</option>)}
                </select>
              </div>

              <div style={styles.inputGroup}>
                <label style={styles.label}>Livro *</label>
                <input type="text" placeholder="Digite o título do livro..." value={searchLivro} onChange={(e) => setSearchLivro(e.target.value)} style={styles.searchInput} />
                <select value={formData.livro_id} onChange={(e) => setFormData({ ...formData, livro_id: e.target.value })} required style={styles.input} size="6">
                  <option value="">Selecione um livro</option>
                  {livrosFiltrados.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.titulo} {modalType === 'emprestimo' ? `(${l.exemplares_disponiveis || 0} disponível)` : ''}
                    </option>
                  ))}
                </select>
              </div>

              {modalType === 'reserva' && formData.livro_id && (
                <div style={styles.calendarSection}>
                  <div style={styles.calendarHeaderRow}>
                    <div>
                      <label style={styles.label}>Data desejada *</label>
                      <div style={styles.calendarHint}>Selecione no calendário. Datas sem disponibilidade ficam desabilitadas.</div>
                    </div>
                    <div style={styles.calendarMeta}>
                      <div><strong>Primeira data livre:</strong> {availabilityData?.proxima_data_disponivel ? formatDateBR(availabilityData.proxima_data_disponivel) : '-'}</div>
                      <div><strong>Janela de reserva:</strong> {availabilityData?.hold_days || 2} dia(s)</div>
                    </div>
                  </div>
                  {availabilityLoading ? <div style={styles.loadingBox}>Calculando disponibilidade...</div> : <AvailabilityCalendar availabilityData={availabilityData} selectedDate={formData.data_reserva_desejada} onSelect={(date) => setFormData({ ...formData, data_reserva_desejada: date })} />}
                  {formData.data_reserva_desejada && <div style={styles.selectedDate}>Data escolhida: <strong>{formatDateBR(formData.data_reserva_desejada)}</strong></div>}
                </div>
              )}

              <div style={styles.inputGroup}>
                <label style={styles.label}>Observações</label>
                <textarea value={formData.observacoes} onChange={(e) => setFormData({ ...formData, observacoes: e.target.value })} style={{ ...styles.input, minHeight: '90px', resize: 'vertical' }} placeholder="Observações opcionais..." />
              </div>

              <div style={styles.modalFooter}>
                <button type="button" onClick={closeModal} style={styles.btnCancel}>Cancelar</button>
                <button type="submit" style={styles.btnSave}>Salvar</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

const styles = {
  page: { padding: '24px', maxWidth: '1400px', margin: '0 auto' },
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px', flexWrap: 'wrap', gap: '16px' },
  title: { fontSize: '28px', color: '#1B5E4E', marginBottom: '4px' },
  subtitle: { color: '#64748b', fontSize: '14px' },
  btnGroup: { display: 'flex', gap: '12px', flexWrap: 'wrap' },
  btnPrimary: { background: 'linear-gradient(135deg, #1B5E4E 0%, #2B8A7B 100%)', color: 'white', border: 'none', padding: '12px 20px', borderRadius: '8px', fontWeight: '600', cursor: 'pointer' },
  btnSecondary: { background: '#eff6ff', color: '#1d4ed8', border: '1px solid #bfdbfe', padding: '12px 20px', borderRadius: '8px', fontWeight: '600', cursor: 'pointer' },
  tabs: { display: 'flex', gap: '8px', marginBottom: '24px', borderBottom: '2px solid #e2e8f0' },
  tab: { padding: '12px 20px', background: 'none', border: 'none', borderBottom: '3px solid transparent', cursor: 'pointer', color: '#64748b', fontWeight: 600 },
  tabActive: { color: '#1B5E4E', borderBottomColor: '#1B5E4E' },
  loading: { background: 'white', padding: '24px', borderRadius: '12px' },
  loadingBox: { background: '#f8fafc', padding: '16px', borderRadius: '12px', color: '#64748b' },
  tableContainer: { background: 'white', borderRadius: '14px', padding: '18px', boxShadow: '0 1px 3px rgba(0,0,0,0.08)', overflowX: 'auto' },
  table: { width: '100%', borderCollapse: 'collapse' },
  th: { textAlign: 'left', padding: '12px', fontSize: '13px', color: '#64748b', borderBottom: '1px solid #e2e8f0' },
  td: { padding: '12px', borderBottom: '1px solid #f1f5f9', verticalAlign: 'top' },
  tr: { background: 'white' },
  emptyState: { textAlign: 'center', padding: '32px', color: '#94a3b8' },
  badge: { display: 'inline-flex', padding: '4px 10px', borderRadius: '999px', fontSize: '12px', fontWeight: 700, textTransform: 'capitalize' },
  badgeSuccess: { background: '#dcfce7', color: '#166534' },
  badgeWarning: { background: '#fef3c7', color: '#92400e' },
  badgeDanger: { background: '#fee2e2', color: '#b91c1c' },
  badgeNeutral: { background: '#e2e8f0', color: '#334155' },
  actionsInline: { display: 'flex', gap: '8px', flexWrap: 'wrap' },
  btnMini: { border: '1px solid #cbd5e1', background: 'white', color: '#0f172a', borderRadius: '8px', padding: '6px 10px', cursor: 'pointer' },
  btnMiniGreen: { background: '#dcfce7', borderColor: '#bbf7d0', color: '#166534' },
  btnMiniWarn: { background: '#fef3c7', borderColor: '#fde68a', color: '#92400e' },
  btnMiniDanger: { background: '#fee2e2', borderColor: '#fecaca', color: '#b91c1c' },
  modal: { position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px', zIndex: 30, overflowY: 'auto' },
  modalContent: { background: 'white', borderRadius: '16px', width: '100%', maxWidth: '920px', maxHeight: '92vh', overflowY: 'auto' },
  modalHeader: { padding: '20px 24px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' },
  btnClose: { border: 'none', background: 'transparent', fontSize: '28px', cursor: 'pointer', lineHeight: 1 },
  form: { padding: '24px', display: 'flex', flexDirection: 'column', gap: '18px' },
  inputGroup: { display: 'flex', flexDirection: 'column', gap: '8px' },
  label: { fontSize: '14px', fontWeight: 600, color: '#1B5E4E' },
  input: { padding: '12px', border: '1px solid #cbd5e1', borderRadius: '10px', fontSize: '14px' },
  searchInput: { padding: '12px', border: '1px solid #cbd5e1', borderRadius: '10px', fontSize: '14px' },
  modalFooter: { display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '8px' },
  btnCancel: { padding: '12px 18px', borderRadius: '10px', border: '1px solid #cbd5e1', background: '#fff', cursor: 'pointer' },
  btnSave: { padding: '12px 18px', borderRadius: '10px', border: 'none', background: 'linear-gradient(135deg, #1B5E4E 0%, #2B8A7B 100%)', color: '#fff', fontWeight: 600, cursor: 'pointer' },
  calendarSection: { background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '16px' },
  calendarHeaderRow: { display: 'flex', justifyContent: 'space-between', gap: '16px', flexWrap: 'wrap', marginBottom: '12px' },
  calendarMeta: { fontSize: '13px', color: '#334155', display: 'flex', flexDirection: 'column', gap: '4px' },
  calendarHint: { fontSize: '12px', color: '#64748b' },
  calendarWrapper: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '12px' },
  calendarMonth: { background: 'white', borderRadius: '12px', padding: '12px', border: '1px solid #e2e8f0' },
  calendarMonthTitle: { fontWeight: 700, color: '#1B5E4E', marginBottom: '10px' },
  calendarGrid: { display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '6px' },
  calendarWeekday: { textAlign: 'center', fontSize: '12px', color: '#64748b', paddingBottom: '4px' },
  calendarDay: { height: '36px', borderRadius: '8px', border: '1px solid #e2e8f0', background: '#fff', cursor: 'pointer' },
  calendarDayBlocked: { background: '#f8fafc', color: '#94a3b8', cursor: 'not-allowed', borderColor: '#e2e8f0' },
  calendarDayFree: { background: '#ecfdf5', color: '#166534', borderColor: '#bbf7d0' },
  calendarDaySelected: { background: '#1B5E4E', color: '#fff', borderColor: '#1B5E4E' },
  selectedDate: { marginTop: '12px', color: '#0f172a' }
};

export default Emprestimos;

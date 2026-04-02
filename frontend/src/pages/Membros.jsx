import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

const Membros = () => {
  const [membros, setMembros] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingMembro, setEditingMembro] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [saving, setSaving] = useState(false);

  const { user } = useAuth();
  const canEdit = ['admin', 'coordenador', 'bibliotecario'].includes(user?.tipo);

  const [formData, setFormData] = useState({
    nome_completo: '',
    cpf: '',
    telefone: '',
    celular: '',
    email: '',
    data_nascimento: '',
    endereco: '',
    cidade: '',
    estado: 'MG',
    professor_ebd: false,
    cargo: ''
  });

  useEffect(() => {
    if (!showModal) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, [showModal]);

  useEffect(() => {
    fetchMembros();
  }, []);

  const fetchMembros = async () => {
    try {
      const response = await api.get('/membros');
      setMembros(response.data);
    } catch (error) {
      console.error('Erro ao buscar membros:', error);
      alert('Erro ao carregar membros: ' + (error.response?.data?.error || error.message));
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    
    try {
      console.log('📤 Enviando dados:', formData);
      
      if (editingMembro) {
        const response = await api.put(`/membros/${editingMembro.id}`, formData);
        console.log('✅ Resposta da edição:', response.data);
        alert('Membro atualizado com sucesso!');
      } else {
        const response = await api.post('/membros', formData);
        console.log('✅ Resposta do cadastro:', response.data);
        alert('Membro cadastrado com sucesso!');
      }
      
      fetchMembros();
      resetForm();
    } catch (error) {
      console.error('❌ Erro completo:', error);
      console.error('❌ Resposta do servidor:', error.response?.data);
      
      const errorMessage = error.response?.data?.error 
        || error.response?.data?.message
        || error.message 
        || 'Erro desconhecido ao salvar membro';
      
      alert('ERRO AO SALVAR:\n\n' + errorMessage);
    } finally {
      setSaving(false);
    }
  };

  const resetForm = () => {
    setFormData({
      nome_completo: '',
      cpf: '',
      telefone: '',
      celular: '',
      email: '',
      data_nascimento: '',
      endereco: '',
      cidade: '',
      estado: 'MG',
      professor_ebd: false,
      cargo: ''
    });
    setEditingMembro(null);
    setShowModal(false);
  };

  const handleEdit = (membro) => {
    setEditingMembro(membro);
    setFormData({
      ...membro,
      data_nascimento: membro.data_nascimento?.split('T')[0] || ''
    });
    setShowModal(true);
  };

  const filteredMembros = membros.filter(m => 
    m.nome_completo?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    m.cpf?.includes(searchTerm)
  );

  return (
    <div style={styles.page}>
      <div style={styles.header}>
        <div>
          <h1 style={styles.title}>Membros</h1>
          <p style={styles.subtitle}>Gerenciamento de membros da igreja</p>
        </div>
        
        {canEdit && (
          <button onClick={() => setShowModal(true)} style={styles.btnAdd}>
            <span style={{ fontSize: '20px' }}>+</span>
            Novo Membro
          </button>
        )}
      </div>

      {/* BUSCA */}
      <div style={styles.searchBox}>
        <svg style={styles.searchIcon} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
        <input
          type="text"
          placeholder="Buscar por nome ou CPF..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          style={styles.searchInput}
        />
      </div>

      {/* TABELA */}
      {loading ? (
        <div style={styles.loading}>Carregando...</div>
      ) : (
        <div style={styles.tableContainer}>
          <table style={styles.table}>
            <thead>
              <tr>
                <th style={styles.th}>Nome</th>
                <th style={styles.th}>Telefone</th>
                <th style={styles.th}>Email</th>
                <th style={styles.th}>Professor EBD</th>
                <th style={styles.th}>Cargo</th>
                {canEdit && <th style={styles.th}>Ações</th>}
              </tr>
            </thead>
            <tbody>
              {filteredMembros.length === 0 ? (
                <tr>
                  <td colSpan={canEdit ? 6 : 5} style={styles.emptyState}>
                    {searchTerm ? 'Nenhum membro encontrado' : 'Nenhum membro cadastrado'}
                  </td>
                </tr>
              ) : (
                filteredMembros.map(membro => (
                  <tr key={membro.id} style={styles.tr}>
                    <td style={styles.td}><strong>{membro.nome_completo}</strong></td>
                    <td style={styles.td}>{membro.celular || membro.telefone || '-'}</td>
                    <td style={styles.td}>{membro.email || '-'}</td>
                    <td style={styles.td}>
                      {membro.professor_ebd ? (
                        <span style={styles.badgeSuccess}>Sim</span>
                      ) : (
                        <span style={styles.badgeNeutral}>Não</span>
                      )}
                    </td>
                    <td style={styles.td}>{membro.cargo || '-'}</td>
                    {canEdit && (
                      <td style={styles.td}>
                        <button onClick={() => handleEdit(membro)} style={styles.btnEdit}>
                          Editar
                        </button>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* MODAL */}
      {showModal && (
        <div style={styles.modal} onClick={(e) => e.target === e.currentTarget && resetForm()}>
          <div style={styles.modalContent}>
            <div style={styles.modalHeader}>
              <h2>{editingMembro ? 'Editar Membro' : 'Novo Membro'}</h2>
              <button onClick={resetForm} style={styles.btnClose}>×</button>
            </div>
            
            <form onSubmit={handleSubmit} style={styles.form}>
              <div style={styles.inputGroup}>
                <label style={styles.label}>Nome Completo *</label>
                <input
                  type="text"
                  value={formData.nome_completo}
                  onChange={(e) => setFormData({...formData, nome_completo: e.target.value})}
                  required
                  style={styles.input}
                  placeholder="Nome completo do membro"
                />
              </div>

              <div style={styles.row}>
                <div style={styles.inputGroup}>
                  <label style={styles.label}>CPF</label>
                  <input
                    type="text"
                    value={formData.cpf}
                    onChange={(e) => setFormData({...formData, cpf: e.target.value})}
                    style={styles.input}
                    placeholder="000.000.000-00"
                  />
                </div>

                <div style={styles.inputGroup}>
                  <label style={styles.label}>Data de Nascimento</label>
                  <input
                    type="date"
                    value={formData.data_nascimento}
                    onChange={(e) => setFormData({...formData, data_nascimento: e.target.value})}
                    style={styles.input}
                  />
                </div>
              </div>

              <div style={styles.row}>
                <div style={styles.inputGroup}>
                  <label style={styles.label}>Telefone</label>
                  <input
                    type="tel"
                    value={formData.telefone}
                    onChange={(e) => setFormData({...formData, telefone: e.target.value})}
                    style={styles.input}
                    placeholder="(33) 3333-3333"
                  />
                </div>

                <div style={styles.inputGroup}>
                  <label style={styles.label}>Celular</label>
                  <input
                    type="tel"
                    value={formData.celular}
                    onChange={(e) => setFormData({...formData, celular: e.target.value})}
                    style={styles.input}
                    placeholder="(33) 99999-9999"
                  />
                </div>
              </div>

              <div style={styles.inputGroup}>
                <label style={styles.label}>Email</label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({...formData, email: e.target.value})}
                  style={styles.input}
                  placeholder="email@exemplo.com"
                />
              </div>

              <div style={styles.inputGroup}>
                <label style={styles.label}>Endereço</label>
                <input
                  type="text"
                  value={formData.endereco}
                  onChange={(e) => setFormData({...formData, endereco: e.target.value})}
                  style={styles.input}
                  placeholder="Rua, número, complemento"
                />
              </div>

              <div style={styles.row}>
                <div style={styles.inputGroup}>
                  <label style={styles.label}>Cidade</label>
                  <input
                    type="text"
                    value={formData.cidade}
                    onChange={(e) => setFormData({...formData, cidade: e.target.value})}
                    style={styles.input}
                    placeholder="Nome da cidade"
                  />
                </div>

                <div style={styles.inputGroup}>
                  <label style={styles.label}>Estado</label>
                  <select
                    value={formData.estado}
                    onChange={(e) => setFormData({...formData, estado: e.target.value})}
                    style={styles.input}
                  >
                    <option value="MG">MG</option>
                    <option value="SP">SP</option>
                    <option value="RJ">RJ</option>
                    <option value="ES">ES</option>
                    <option value="BA">BA</option>
                  </select>
                </div>
              </div>

              <div style={styles.inputGroup}>
                <label style={styles.label}>Cargo/Função</label>
                <input
                  type="text"
                  value={formData.cargo}
                  onChange={(e) => setFormData({...formData, cargo: e.target.value})}
                  style={styles.input}
                  placeholder="Ex: Diácono, Presbítero, Músico..."
                />
              </div>

              <div style={styles.checkboxGroup}>
                <label style={styles.checkboxLabel}>
                  <input
                    type="checkbox"
                    checked={formData.professor_ebd}
                    onChange={(e) => setFormData({...formData, professor_ebd: e.target.checked})}
                    style={styles.checkbox}
                  />
                  <div>
                    <strong>É Professor da Escola Bíblica Dominical (EBD)</strong>
                    <div style={styles.checkboxHelper}>
                      Professores EBD têm direito a 4 livros por 180 dias
                    </div>
                  </div>
                </label>
              </div>

              <div style={styles.modalFooter}>
                <button type="button" onClick={resetForm} style={styles.btnCancel} disabled={saving}>
                  Cancelar
                </button>
                <button type="submit" style={styles.btnSave} disabled={saving}>
                  {saving ? 'Salvando...' : 'Cadastrar'}
                </button>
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
  btnAdd: {
    background: 'linear-gradient(135deg, #1B5E4E 0%, #2B8A7B 100%)',
    color: 'white',
    border: 'none',
    padding: '12px 24px',
    borderRadius: '8px',
    fontWeight: '600',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    fontSize: '15px'
  },
  searchBox: { background: 'white', borderRadius: '12px', padding: '12px 16px', display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' },
  searchIcon: { width: '20px', height: '20px', stroke: '#64748b' },
  searchInput: { flex: 1, border: 'none', outline: 'none', fontSize: '15px' },
  tableContainer: { background: 'white', borderRadius: '12px', overflow: 'hidden', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' },
  table: { width: '100%', borderCollapse: 'collapse' },
  th: { background: '#f8fafc', padding: '16px', textAlign: 'left', fontWeight: '600', color: '#1B5E4E', fontSize: '14px', borderBottom: '2px solid #e2e8f0' },
  tr: { transition: 'background 0.2s' },
  td: { padding: '16px', borderBottom: '1px solid #e2e8f0', fontSize: '14px' },
  badgeSuccess: { display: 'inline-block', padding: '4px 12px', borderRadius: '20px', fontSize: '12px', fontWeight: '600', background: '#d1fae5', color: '#059669' },
  badgeNeutral: { display: 'inline-block', padding: '4px 12px', borderRadius: '20px', fontSize: '12px', fontWeight: '600', background: '#f1f5f9', color: '#64748b' },
  btnEdit: { background: '#2B8A7B', color: 'white', border: 'none', padding: '6px 16px', borderRadius: '6px', fontSize: '13px', cursor: 'pointer' },
  loading: { textAlign: 'center', padding: '48px', color: '#64748b' },
  emptyState: { textAlign: 'center', padding: '48px', color: '#64748b' },
  modal: { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '20px', overflowY: 'auto' },
  modalContent: { background: 'white', borderRadius: '12px', maxWidth: '700px', width: '100%', maxHeight: '90vh', overflow: 'auto' },
  modalHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '24px', borderBottom: '1px solid #e2e8f0', position: 'sticky', top: 0, background: 'white', zIndex: 1 },
  btnClose: { background: 'none', border: 'none', fontSize: '32px', cursor: 'pointer', color: '#64748b' },
  form: { padding: '24px', overflowY: 'auto' },
  row: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' },
  inputGroup: { marginBottom: '20px' },
  label: { display: 'block', marginBottom: '8px', fontWeight: '600', color: '#1B5E4E', fontSize: '14px' },
  input: { width: '100%', padding: '12px', border: '2px solid #e2e8f0', borderRadius: '8px', fontSize: '15px', outline: 'none', fontFamily: 'inherit' },
  checkboxGroup: { marginBottom: '20px', padding: '16px', background: '#f0fdf4', border: '2px solid #bbf7d0', borderRadius: '8px' },
  checkboxLabel: { display: 'flex', gap: '12px', alignItems: 'flex-start', cursor: 'pointer' },
  checkbox: { marginTop: '4px', width: '18px', height: '18px', cursor: 'pointer' },
  checkboxHelper: { fontSize: '13px', color: '#166534', marginTop: '4px' },
  modalFooter: { display: 'flex', gap: '12px', justifyContent: 'flex-end', paddingTop: '24px', borderTop: '1px solid #e2e8f0', position: 'sticky', bottom: 0, background: 'white' },
  btnCancel: { padding: '12px 24px', border: '2px solid #e2e8f0', background: 'white', borderRadius: '8px', cursor: 'pointer', fontWeight: '500' },
  btnSave: { padding: '12px 24px', background: 'linear-gradient(135deg, #1B5E4E 0%, #2B8A7B 100%)', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: '600' }
};

export default Membros;

import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

const emptyForm = {
  nome: '',
  telefone: '',
  email: '',
  cidade: '',
  site: '',
  endereco: '',
  estado: '',
  pais: ''
};

const Editoras = () => {
  const [editoras, setEditoras] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingEditora, setEditingEditora] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [formData, setFormData] = useState(emptyForm);

  const { user } = useAuth();
  const canEdit = ['admin', 'coordenador', 'bibliotecario'].includes(user?.tipo);

  useEffect(() => {
    if (!showModal) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, [showModal]);

  useEffect(() => {
    fetchEditoras();
  }, []);

  const fetchEditoras = async () => {
    try {
      const response = await api.get('/editoras');
      setEditoras(response.data);
    } catch (error) {
      console.error('Erro ao buscar editoras:', error);
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setFormData(emptyForm);
    setEditingEditora(null);
    setShowModal(false);
  };

  const handleEdit = (editora) => {
    setEditingEditora(editora);
    setFormData({
      nome: editora.nome || '',
      telefone: editora.telefone || '',
      email: editora.email || '',
      cidade: editora.cidade || '',
      site: editora.site || '',
      endereco: editora.endereco || '',
      estado: editora.estado || '',
      pais: editora.pais || ''
    });
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingEditora) {
        await api.put(`/editoras/${editingEditora.id}`, formData);
        alert('Editora atualizada com sucesso!');
      } else {
        await api.post('/editoras', formData);
        alert('Editora criada com sucesso!');
      }
      fetchEditoras();
      resetForm();
    } catch (error) {
      alert(error.response?.data?.error || `Erro ao ${editingEditora ? 'atualizar' : 'criar'} editora`);
    }
  };

  const filteredEditoras = editoras.filter((e) =>
    e.nome?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div style={styles.page}>
      <div style={styles.header}>
        <div>
          <h1 style={styles.title}>Editoras</h1>
          <p style={styles.subtitle}>Gerenciamento de editoras</p>
        </div>
        {canEdit && (
          <button onClick={() => { setEditingEditora(null); setFormData(emptyForm); setShowModal(true); }} style={styles.btnAdd}>
            <span style={{ fontSize: '20px' }}>+</span>
            Nova Editora
          </button>
        )}
      </div>

      <div style={styles.searchBox}>
        <input type="text" placeholder="Buscar editora..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} style={styles.searchInput} />
      </div>

      {loading ? <div style={styles.loading}>Carregando...</div> : (
        <div style={styles.tableContainer}>
          <table style={styles.table}>
            <thead><tr><th style={styles.th}>Nome</th><th style={styles.th}>Telefone</th><th style={styles.th}>Email</th><th style={styles.th}>Cidade</th>{canEdit && <th style={styles.th}>Ações</th>}</tr></thead>
            <tbody>
              {filteredEditoras.length === 0 ? <tr><td colSpan={canEdit ? 5 : 4} style={styles.emptyState}>Nenhuma editora encontrada</td></tr> : filteredEditoras.map(editora => (
                <tr key={editora.id}><td style={styles.td}><strong>{editora.nome}</strong></td><td style={styles.td}>{editora.telefone || '-'}</td><td style={styles.td}>{editora.email || '-'}</td><td style={styles.td}>{editora.cidade || '-'}</td>{canEdit && <td style={styles.td}><button onClick={() => handleEdit(editora)} style={styles.btnEdit}>Editar</button></td>}</tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showModal && (
        <div style={styles.modal} onClick={(e) => e.target === e.currentTarget && resetForm()}>
          <div style={styles.modalContent}>
            <div style={styles.modalHeader}><h2>{editingEditora ? 'Editar Editora' : 'Nova Editora'}</h2><button onClick={resetForm} style={styles.btnClose}>×</button></div>
            <form onSubmit={handleSubmit} style={styles.form}>
              <div style={styles.inputGroup}><label style={styles.label}>Nome *</label><input type="text" value={formData.nome} onChange={(e) => setFormData({...formData, nome: e.target.value})} required style={styles.input} placeholder="Ex: Editora Fiel, Vida Nova..." /></div>
              <div style={styles.inputGroup}><label style={styles.label}>Telefone</label><input type="tel" value={formData.telefone} onChange={(e) => setFormData({...formData, telefone: e.target.value})} style={styles.input} placeholder="(11) 98765-4321" /></div>
              <div style={styles.inputGroup}><label style={styles.label}>Email</label><input type="email" value={formData.email} onChange={(e) => setFormData({...formData, email: e.target.value})} style={styles.input} placeholder="contato@editora.com.br" /></div>
              <div style={styles.inputGroup}><label style={styles.label}>Cidade</label><input type="text" value={formData.cidade} onChange={(e) => setFormData({...formData, cidade: e.target.value})} style={styles.input} placeholder="São Paulo" /></div>
              <div style={styles.inputGroup}><label style={styles.label}>Estado</label><input type="text" value={formData.estado} onChange={(e) => setFormData({...formData, estado: e.target.value})} style={styles.input} placeholder="SP" /></div>
              <div style={styles.inputGroup}><label style={styles.label}>País</label><input type="text" value={formData.pais} onChange={(e) => setFormData({...formData, pais: e.target.value})} style={styles.input} placeholder="Brasil" /></div>
              <div style={styles.inputGroup}><label style={styles.label}>Site</label><input type="text" value={formData.site} onChange={(e) => setFormData({...formData, site: e.target.value})} style={styles.input} placeholder="https://..." /></div>
              <div style={styles.inputGroup}><label style={styles.label}>Endereço</label><input type="text" value={formData.endereco} onChange={(e) => setFormData({...formData, endereco: e.target.value})} style={styles.input} placeholder="Rua, número, bairro" /></div>
              <div style={styles.modalFooter}><button type="button" onClick={resetForm} style={styles.btnCancel}>Cancelar</button><button type="submit" style={styles.btnSave}>{editingEditora ? 'Atualizar' : 'Salvar'}</button></div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

const styles = { page: { padding: '24px', maxWidth: '1400px', margin: '0 auto' }, header: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px', flexWrap: 'wrap', gap: '16px' }, title: { fontSize: '28px', color: '#1B5E4E' }, subtitle: { color: '#64748b', fontSize: '14px' }, btnAdd: { background: 'linear-gradient(135deg, #1B5E4E 0%, #2B8A7B 100%)', color: 'white', border: 'none', padding: '12px 24px', borderRadius: '8px', fontWeight: '600', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '15px' }, searchBox: { background: 'white', borderRadius: '12px', padding: '12px 16px', marginBottom: '24px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }, searchInput: { flex: 1, border: 'none', outline: 'none', fontSize: '15px', width: '100%' }, tableContainer: { background: 'white', borderRadius: '12px', overflow: 'hidden', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }, table: { width: '100%', borderCollapse: 'collapse' }, th: { background: '#f8fafc', padding: '16px', textAlign: 'left', fontWeight: '600', color: '#1B5E4E', fontSize: '14px' }, td: { padding: '16px', borderBottom: '1px solid #e2e8f0', fontSize: '14px' }, btnEdit: { background: '#2B8A7B', color: 'white', border: 'none', padding: '6px 16px', borderRadius: '6px', cursor: 'pointer' }, loading: { textAlign: 'center', padding: '48px', color: '#64748b' }, emptyState: { textAlign: 'center', padding: '48px', color: '#64748b' }, modal: { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '20px', overflowY: 'auto' }, modalContent: { background: 'white', borderRadius: '12px', maxWidth: '600px', width: '100%', maxHeight: 'calc(100vh - 40px)', display: 'flex', flexDirection: 'column', overflow: 'hidden' }, modalHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '24px', borderBottom: '1px solid #e2e8f0' }, btnClose: { background: 'none', border: 'none', fontSize: '32px', cursor: 'pointer' }, form: { padding: '24px', overflowY: 'auto' }, inputGroup: { marginBottom: '20px' }, label: { display: 'block', marginBottom: '8px', fontWeight: '600', color: '#1B5E4E' }, input: { width: '100%', padding: '12px', border: '2px solid #e2e8f0', borderRadius: '8px', fontSize: '15px', outline: 'none' }, modalFooter: { display: 'flex', gap: '12px', justifyContent: 'flex-end', paddingTop: '24px', borderTop: '1px solid #e2e8f0' }, btnCancel: { padding: '12px 24px', border: '2px solid #e2e8f0', background: 'white', borderRadius: '8px', cursor: 'pointer' }, btnSave: { padding: '12px 24px', background: 'linear-gradient(135deg, #1B5E4E 0%, #2B8A7B 100%)', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: '600' } };

export default Editoras;

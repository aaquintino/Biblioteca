import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

const emptyForm = {
  nome: '',
  nacionalidade: '',
  biografia: '',
  data_nascimento: '',
  data_falecimento: ''
};

const Autores = () => {
  const [autores, setAutores] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingAutor, setEditingAutor] = useState(null);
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

  useEffect(() => { fetchAutores(); }, []);

  const fetchAutores = async () => {
    try {
      const response = await api.get('/autores');
      setAutores(response.data);
    } catch (error) {
      console.error('Erro ao buscar autores:', error);
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setFormData(emptyForm);
    setEditingAutor(null);
    setShowModal(false);
  };

  const handleEdit = (autor) => {
    setEditingAutor(autor);
    setFormData({
      nome: autor.nome || '',
      nacionalidade: autor.nacionalidade || '',
      biografia: autor.biografia || '',
      data_nascimento: autor.data_nascimento ? String(autor.data_nascimento).slice(0, 10) : '',
      data_falecimento: autor.data_falecimento ? String(autor.data_falecimento).slice(0, 10) : ''
    });
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingAutor) {
        await api.put(`/autores/${editingAutor.id}`, formData);
        alert('Autor atualizado com sucesso!');
      } else {
        await api.post('/autores', formData);
        alert('Autor criado com sucesso!');
      }
      fetchAutores();
      resetForm();
    } catch (error) {
      alert(error.response?.data?.error || `Erro ao ${editingAutor ? 'atualizar' : 'criar'} autor`);
    }
  };

  const filteredAutores = autores.filter((a) => a.nome?.toLowerCase().includes(searchTerm.toLowerCase()));

  return (
    <div style={styles.page}>
      <div style={styles.header}>
        <div>
          <h1 style={styles.title}>Autores</h1>
          <p style={styles.subtitle}>Gerenciamento de autores de livros</p>
        </div>
        {canEdit && (
          <button onClick={() => { setEditingAutor(null); setFormData(emptyForm); setShowModal(true); }} style={styles.btnAdd}>
            <span style={{ fontSize: '20px' }}>+</span>
            Novo Autor
          </button>
        )}
      </div>

      <div style={styles.searchBox}>
        <svg style={styles.searchIcon} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
        <input type="text" placeholder="Buscar autor..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} style={styles.searchInput} />
      </div>

      {loading ? (
        <div style={styles.loading}>Carregando...</div>
      ) : (
        <div style={styles.tableContainer}>
          <table style={styles.table}>
            <thead>
              <tr>
                <th style={styles.th}>Nome</th>
                <th style={styles.th}>Nacionalidade</th>
                <th style={styles.th}>Biografia</th>
                {canEdit && <th style={styles.th}>Ações</th>}
              </tr>
            </thead>
            <tbody>
              {filteredAutores.length === 0 ? (
                <tr>
                  <td colSpan={canEdit ? 4 : 3} style={styles.emptyState}>{searchTerm ? 'Nenhum autor encontrado' : 'Nenhum autor cadastrado'}</td>
                </tr>
              ) : (
                filteredAutores.map((autor) => (
                  <tr key={autor.id} style={styles.tr}>
                    <td style={styles.td}><strong>{autor.nome}</strong></td>
                    <td style={styles.td}>{autor.nacionalidade || '-'}</td>
                    <td style={styles.td}>{autor.biografia ? `${autor.biografia.substring(0, 100)}${autor.biografia.length > 100 ? '...' : ''}` : '-'}</td>
                    {canEdit && <td style={styles.td}><button onClick={() => handleEdit(autor)} style={styles.btnEdit}>Editar</button></td>}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {showModal && (
        <div style={styles.modal} onClick={(e) => e.target === e.currentTarget && resetForm()}>
          <div style={styles.modalContent}>
            <div style={styles.modalHeader}>
              <h2>{editingAutor ? 'Editar Autor' : 'Novo Autor'}</h2>
              <button onClick={resetForm} style={styles.btnClose}>×</button>
            </div>
            <form onSubmit={handleSubmit} style={styles.form}>
              <div style={styles.inputGroup}><label style={styles.label}>Nome *</label><input type="text" value={formData.nome} onChange={(e) => setFormData({...formData, nome: e.target.value})} required style={styles.input} placeholder="Ex: John Piper, C.S. Lewis..." /></div>
              <div style={styles.inputGroup}><label style={styles.label}>Nacionalidade</label><input type="text" value={formData.nacionalidade} onChange={(e) => setFormData({...formData, nacionalidade: e.target.value})} style={styles.input} placeholder="Ex: Americana, Britânica..." /></div>
              <div style={styles.inputGroup}><label style={styles.label}>Data de nascimento</label><input type="date" value={formData.data_nascimento} onChange={(e) => setFormData({...formData, data_nascimento: e.target.value})} style={styles.input} /></div>
              <div style={styles.inputGroup}><label style={styles.label}>Data de falecimento</label><input type="date" value={formData.data_falecimento} onChange={(e) => setFormData({...formData, data_falecimento: e.target.value})} style={styles.input} /></div>
              <div style={styles.inputGroup}><label style={styles.label}>Biografia</label><textarea value={formData.biografia} onChange={(e) => setFormData({...formData, biografia: e.target.value})} style={{...styles.input, minHeight: '100px'}} placeholder="Breve biografia do autor..." /></div>
              <div style={styles.modalFooter}><button type="button" onClick={resetForm} style={styles.btnCancel}>Cancelar</button><button type="submit" style={styles.btnSave}>{editingAutor ? 'Atualizar' : 'Salvar'}</button></div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

const styles = { page: { padding: '24px', maxWidth: '1400px', margin: '0 auto' }, header: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px', flexWrap: 'wrap', gap: '16px' }, title: { fontSize: '28px', color: '#1B5E4E', marginBottom: '4px' }, subtitle: { color: '#64748b', fontSize: '14px' }, btnAdd: { background: 'linear-gradient(135deg, #1B5E4E 0%, #2B8A7B 100%)', color: 'white', border: 'none', padding: '12px 24px', borderRadius: '8px', fontWeight: '600', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '15px' }, searchBox: { background: 'white', borderRadius: '12px', padding: '12px 16px', display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }, searchIcon: { width: '20px', height: '20px', stroke: '#64748b' }, searchInput: { flex: 1, border: 'none', outline: 'none', fontSize: '15px' }, tableContainer: { background: 'white', borderRadius: '12px', overflow: 'hidden', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }, table: { width: '100%', borderCollapse: 'collapse' }, th: { background: '#f8fafc', padding: '16px', textAlign: 'left', fontWeight: '600', color: '#1B5E4E', fontSize: '14px', borderBottom: '2px solid #e2e8f0' }, tr: { transition: 'background 0.2s' }, td: { padding: '16px', borderBottom: '1px solid #e2e8f0', fontSize: '14px' }, btnEdit: { background: '#2B8A7B', color: 'white', border: 'none', padding: '6px 16px', borderRadius: '6px', fontSize: '13px', cursor: 'pointer' }, loading: { textAlign: 'center', padding: '48px', color: '#64748b' }, emptyState: { textAlign: 'center', padding: '48px', color: '#64748b' }, modal: { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '20px', overflowY: 'auto' }, modalContent: { background: 'white', borderRadius: '12px', maxWidth: '600px', width: '100%', maxHeight: 'calc(100vh - 40px)', display: 'flex', flexDirection: 'column', overflow: 'hidden' }, modalHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '24px', borderBottom: '1px solid #e2e8f0' }, btnClose: { background: 'none', border: 'none', fontSize: '32px', cursor: 'pointer', color: '#64748b' }, form: { padding: '24px', overflowY: 'auto' }, inputGroup: { marginBottom: '20px' }, label: { display: 'block', marginBottom: '8px', fontWeight: '600', color: '#1B5E4E', fontSize: '14px' }, input: { width: '100%', padding: '12px', border: '2px solid #e2e8f0', borderRadius: '8px', fontSize: '15px', outline: 'none', fontFamily: 'inherit' }, modalFooter: { display: 'flex', gap: '12px', justifyContent: 'flex-end', paddingTop: '24px', borderTop: '1px solid #e2e8f0' }, btnCancel: { padding: '12px 24px', border: '2px solid #e2e8f0', background: 'white', borderRadius: '8px', cursor: 'pointer', fontWeight: '500' }, btnSave: { padding: '12px 24px', background: 'linear-gradient(135deg, #1B5E4E 0%, #2B8A7B 100%)', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: '600' } };

export default Autores;

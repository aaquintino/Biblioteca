import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

const emptyForm = {
  nome: '',
  descricao: '',
  cor: ''
};

const Categorias = () => {
  const [categorias, setCategorias] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingCategoria, setEditingCategoria] = useState(null);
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

  useEffect(() => { fetchCategorias(); }, []);

  const fetchCategorias = async () => {
    try {
      const response = await api.get('/categorias');
      setCategorias(response.data);
    } catch (error) {
      console.error('Erro ao buscar categorias:', error);
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setFormData(emptyForm);
    setEditingCategoria(null);
    setShowModal(false);
  };

  const handleEdit = (categoria) => {
    setEditingCategoria(categoria);
    setFormData({
      nome: categoria.nome || '',
      descricao: categoria.descricao || '',
      cor: categoria.cor || ''
    });
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingCategoria) {
        await api.put(`/categorias/${editingCategoria.id}`, formData);
        alert('Categoria atualizada com sucesso!');
      } else {
        await api.post('/categorias', formData);
        alert('Categoria criada com sucesso!');
      }
      fetchCategorias();
      resetForm();
    } catch (error) {
      alert(error.response?.data?.error || `Erro ao ${editingCategoria ? 'atualizar' : 'criar'} categoria`);
    }
  };

  const filteredCategorias = categorias.filter((c) => c.nome?.toLowerCase().includes(searchTerm.toLowerCase()));

  return (
    <div style={styles.page}>
      <div style={styles.header}>
        <div>
          <h1 style={styles.title}>Categorias</h1>
          <p style={styles.subtitle}>Gerenciamento de categorias de livros</p>
        </div>
        {canEdit && (
          <button onClick={() => { setEditingCategoria(null); setFormData(emptyForm); setShowModal(true); }} style={styles.btnAdd}>
            <span style={{ fontSize: '20px' }}>+</span>
            Nova Categoria
          </button>
        )}
      </div>

      <div style={styles.searchBox}>
        <svg style={styles.searchIcon} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
        <input type="text" placeholder="Buscar categoria..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} style={styles.searchInput} />
      </div>

      {loading ? (
        <div style={styles.loading}>Carregando...</div>
      ) : (
        <div style={styles.tableContainer}>
          <table style={styles.table}>
            <thead>
              <tr>
                <th style={styles.th}>Nome</th>
                <th style={styles.th}>Descrição</th>
                {canEdit && <th style={styles.th}>Ações</th>}
              </tr>
            </thead>
            <tbody>
              {filteredCategorias.length === 0 ? (
                <tr><td colSpan={canEdit ? 3 : 2} style={styles.emptyState}>{searchTerm ? 'Nenhuma categoria encontrada' : 'Nenhuma categoria cadastrada'}</td></tr>
              ) : (
                filteredCategorias.map((categoria) => (
                  <tr key={categoria.id} style={styles.tr}>
                    <td style={styles.td}><strong>{categoria.nome}</strong></td>
                    <td style={styles.td}>{categoria.descricao || '-'}</td>
                    {canEdit && <td style={styles.td}><button onClick={() => handleEdit(categoria)} style={styles.btnEdit}>Editar</button></td>}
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
              <h2>{editingCategoria ? 'Editar Categoria' : 'Nova Categoria'}</h2>
              <button onClick={resetForm} style={styles.btnClose}>×</button>
            </div>
            <form onSubmit={handleSubmit} style={styles.form}>
              <div style={styles.inputGroup}><label style={styles.label}>Nome *</label><input type="text" value={formData.nome} onChange={(e) => setFormData({...formData, nome: e.target.value})} required style={styles.input} placeholder="Ex: Teologia, Bíblia, História..." /></div>
              <div style={styles.inputGroup}><label style={styles.label}>Descrição</label><textarea value={formData.descricao} onChange={(e) => setFormData({...formData, descricao: e.target.value})} style={{...styles.input, minHeight: '80px'}} placeholder="Descrição opcional da categoria..." /></div>
              <div style={styles.inputGroup}><label style={styles.label}>Cor</label><input type="text" value={formData.cor} onChange={(e) => setFormData({...formData, cor: e.target.value})} style={styles.input} placeholder="#1B5E4E" /></div>
              <div style={styles.modalFooter}><button type="button" onClick={resetForm} style={styles.btnCancel}>Cancelar</button><button type="submit" style={styles.btnSave}>{editingCategoria ? 'Atualizar' : 'Salvar'}</button></div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

const styles = { page: { padding: '24px', maxWidth: '1400px', margin: '0 auto' }, header: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px', flexWrap: 'wrap', gap: '16px' }, title: { fontSize: '28px', color: '#1B5E4E', marginBottom: '4px' }, subtitle: { color: '#64748b', fontSize: '14px' }, btnAdd: { background: 'linear-gradient(135deg, #1B5E4E 0%, #2B8A7B 100%)', color: 'white', border: 'none', padding: '12px 24px', borderRadius: '8px', fontWeight: '600', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '15px', transition: 'transform 0.2s' }, searchBox: { background: 'white', borderRadius: '12px', padding: '12px 16px', display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }, searchIcon: { width: '20px', height: '20px', stroke: '#64748b' }, searchInput: { flex: 1, border: 'none', outline: 'none', fontSize: '15px' }, tableContainer: { background: 'white', borderRadius: '12px', overflow: 'hidden', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }, table: { width: '100%', borderCollapse: 'collapse' }, th: { background: '#f8fafc', padding: '16px', textAlign: 'left', fontWeight: '600', color: '#1B5E4E', fontSize: '14px', borderBottom: '2px solid #e2e8f0' }, tr: { transition: 'background 0.2s' }, td: { padding: '16px', borderBottom: '1px solid #e2e8f0', fontSize: '14px' }, btnEdit: { background: '#2B8A7B', color: 'white', border: 'none', padding: '6px 16px', borderRadius: '6px', fontSize: '13px', cursor: 'pointer' }, loading: { textAlign: 'center', padding: '48px', color: '#64748b' }, emptyState: { textAlign: 'center', padding: '48px', color: '#64748b' }, modal: { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '20px', overflowY: 'auto' }, modalContent: { background: 'white', borderRadius: '12px', maxWidth: '500px', width: '100%', maxHeight: 'calc(100vh - 40px)', display: 'flex', flexDirection: 'column', overflow: 'hidden' }, modalHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '24px', borderBottom: '1px solid #e2e8f0' }, btnClose: { background: 'none', border: 'none', fontSize: '32px', cursor: 'pointer', color: '#64748b' }, form: { padding: '24px', overflowY: 'auto' }, inputGroup: { marginBottom: '20px' }, label: { display: 'block', marginBottom: '8px', fontWeight: '600', color: '#1B5E4E', fontSize: '14px' }, input: { width: '100%', padding: '12px', border: '2px solid #e2e8f0', borderRadius: '8px', fontSize: '15px', outline: 'none', fontFamily: 'inherit' }, modalFooter: { display: 'flex', gap: '12px', justifyContent: 'flex-end', paddingTop: '24px', borderTop: '1px solid #e2e8f0' }, btnCancel: { padding: '12px 24px', border: '2px solid #e2e8f0', background: 'white', borderRadius: '8px', cursor: 'pointer', fontWeight: '500' }, btnSave: { padding: '12px 24px', background: 'linear-gradient(135deg, #1B5E4E 0%, #2B8A7B 100%)', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: '600' } };

export default Categorias;

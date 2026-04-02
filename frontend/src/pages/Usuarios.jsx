import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

const Usuarios = () => {
  const [usuarios, setUsuarios] = useState([]);
  const [membros, setMembros] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingUsuario, setEditingUsuario] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');

  const { user } = useAuth();

  // Apenas Admin e Coordenador podem acessar
  const canAccess = ['admin', 'coordenador'].includes(user?.tipo);

  const [formData, setFormData] = useState({
    nome: '',
    username: '',
    email: '',
    senha: '',
    // ✅ Usuário do sistema não deve ser "membro"
    tipo_usuario: 'bibliotecario',
    membro_id: '',
    ativo: true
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
    if (!canAccess) {
      alert('Acesso negado! Apenas Admin e Coordenador podem gerenciar usuários.');
      return;
    }
    fetchUsuarios();
    fetchMembros();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchUsuarios = async () => {
    try {
      const response = await api.get('/usuarios');
      setUsuarios(response.data);
    } catch (error) {
      console.error('Erro ao buscar usuários:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchMembros = async () => {
    try {
      const response = await api.get('/membros');
      setMembros(response.data);
    } catch (error) {
      console.error('Erro ao buscar membros:', error);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    // Validação de tipo de usuário
    if (user.tipo === 'coordenador') {
      if (formData.tipo_usuario === 'admin' || formData.tipo_usuario === 'coordenador') {
        alert('Coordenadores só podem criar Bibliotecários');
        return;
      }
    }

    // Se não escolher vínculo, manda null ao invés de string vazia (mais limpo pro backend)
    const payload = {
      ...formData,
      membro_id: formData.membro_id ? Number(formData.membro_id) : null
    };

    // Se estiver editando e senha vazia, não enviar senha (para manter no backend)
    if (editingUsuario && !payload.senha) {
      delete payload.senha;
    }

    try {
      if (editingUsuario) {
        await api.put(`/usuarios/${editingUsuario.id}`, payload);
      } else {
        await api.post('/usuarios', payload);
      }
      fetchUsuarios();
      resetForm();
    } catch (error) {
      alert(error.response?.data?.error || 'Erro ao salvar usuário');
    }
  };

  const resetForm = () => {
    setFormData({
      nome: '',
      username: '',
      email: '',
      senha: '',
      tipo_usuario: 'bibliotecario',
      membro_id: '',
      ativo: true
    });
    setEditingUsuario(null);
    setShowModal(false);
  };

  const handleEdit = (usuario) => {
    setEditingUsuario(usuario);

    // Garanta que membro_id seja string pro select controlar bem
    const membroIdStr =
      usuario.membro_id !== null && usuario.membro_id !== undefined ? String(usuario.membro_id) : '';

    setFormData({
      ...usuario,
      tipo_usuario: usuario.tipo_usuario || usuario.tipo || 'bibliotecario',
      membro_id: membroIdStr,
      senha: '' // Não preencher senha ao editar
    });

    setShowModal(true);
  };

  const handleMembroChange = (membroId) => {
    const membro = membros.find((m) => m.id === parseInt(membroId, 10));

    if (membro) {
      setFormData((prev) => ({
        ...prev,
        membro_id: String(membroId),
        // preenche automaticamente nome/email ao vincular
        nome: membro.nome_completo,
        email: membro.email || prev.email
      }));
    } else {
      // ✅ NÃO apagar nome/email ao remover vínculo
      setFormData((prev) => ({
        ...prev,
        membro_id: ''
      }));
    }
  };

  const handleToggleStatus = async (usuarioId, ativo) => {
    try {
      if (ativo) {
        await api.delete(`/usuarios/${usuarioId}`);
      } else {
        await api.put(`/usuarios/${usuarioId}/reativar`);
      }
      fetchUsuarios();
    } catch (error) {
      alert(error.response?.data?.error || 'Erro ao alterar status');
    }
  };

  const getTipoBadge = (tipo) => {
    const badges = {
      admin: { class: 'badge-admin', text: 'Admin' },
      coordenador: { class: 'badge-coordenador', text: 'Coordenador' },
      bibliotecario: { class: 'badge-bibliotecario', text: 'Bibliotecário' },
      membro: { class: 'badge-membro', text: 'Membro' }
    };
    return badges[tipo] || badges.bibliotecario;
  };

  const getTiposDisponiveis = () => {
    if (user.tipo === 'admin') {
      return [
        { value: 'admin', label: 'Admin' },
        { value: 'coordenador', label: 'Coordenador' },
        { value: 'bibliotecario', label: 'Bibliotecário' }
      ];
    } else if (user.tipo === 'coordenador') {
      return [{ value: 'bibliotecario', label: 'Bibliotecário' }];
    }
    return [];
  };

  const filteredUsuarios = usuarios.filter(
    (u) =>
      u.nome?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.username?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.email?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (!canAccess) {
    return (
      <div className="page">
        <div className="error-page">
          <h1>Acesso Negado</h1>
          <p>Apenas Administradores e Coordenadores podem gerenciar usuários do sistema.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="header">
        <div>
          <h1>Usuários do Sistema</h1>
          <p className="subtitle">Gerenciamento de acessos ao sistema</p>
        </div>
        <button
          onClick={() => {
            // ao abrir modal para novo usuário, garante defaults corretos
            setEditingUsuario(null);
            setFormData({
              nome: '',
              username: '',
              email: '',
              senha: '',
              tipo_usuario: 'bibliotecario',
              membro_id: '',
              ativo: true
            });
            setShowModal(true);
          }}
          className="btn-add"
        >
          <svg className="icon" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Novo Usuário
        </button>
      </div>

      <div className="info-box">
        <svg className="info-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
          />
        </svg>
        <div>
          <strong>Hierarquia de Permissões:</strong>
          <p className="hierarchy">
            {user.tipo === 'admin'
              ? 'Como Admin, você pode criar: Admin, Coordenador e Bibliotecário'
              : 'Como Coordenador, você pode criar: Bibliotecário'}
          </p>
        </div>
      </div>

      <div className="search-box">
        <svg className="search-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
          />
        </svg>
        <input
          type="text"
          placeholder="Buscar por nome, usuário ou email..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="search-input"
        />
      </div>

      {loading ? (
        <div className="loading">Carregando...</div>
      ) : (
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>Nome</th>
                <th>Username</th>
                <th>Email</th>
                <th>Tipo</th>
                <th>Membro Vinculado</th>
                <th>Status</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {filteredUsuarios.map((usuario) => {
                const tipoUsuario = usuario.tipo_usuario || usuario.tipo;
                const badge = getTipoBadge(tipoUsuario);
                return (
                  <tr key={usuario.id}>
                    <td>
                      <strong>{usuario.nome}</strong>
                    </td>
                    <td>
                      <code>{usuario.username}</code>
                    </td>
                    <td>{usuario.email || '-'}</td>
                    <td>
                      <span className={`badge ${badge.class}`}>{badge.text}</span>
                    </td>
                    <td>
                      {usuario.membro_nome ? (
                        <div>
                          {usuario.membro_nome}
                          {usuario.professor_ebd && <span className="badge badge-ebd">Professor EBD</span>}
                        </div>
                      ) : (
                        '-'
                      )}
                    </td>
                    <td>
                      <span className={`badge ${usuario.ativo ? 'badge-active' : 'badge-inactive'}`}>
                        {usuario.ativo ? 'Ativo' : 'Inativo'}
                      </span>
                    </td>
                    <td>
                      <div className="action-buttons">
                        <button
                          onClick={() => handleEdit(usuario)}
                          className="btn-icon btn-edit"
                          title="Editar"
                        >
                          <svg fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                            />
                          </svg>
                        </button>
                        <button
                          onClick={() => handleToggleStatus(usuario.id, usuario.ativo)}
                          className={`btn-icon ${usuario.ativo ? 'btn-deactivate' : 'btn-activate'}`}
                          title={usuario.ativo ? 'Desativar' : 'Ativar'}
                        >
                          <svg fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            {usuario.ativo ? (
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636"
                              />
                            ) : (
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                              />
                            )}
                          </svg>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {showModal && (
        <div className="modal">
          <div className="modal-content large">
            <div className="modal-header">
              <h2>{editingUsuario ? 'Editar Usuário' : 'Novo Usuário'}</h2>
              <button onClick={resetForm} className="btn-close">
                ×
              </button>
            </div>

            <form onSubmit={handleSubmit} className="form">
              <div className="form-section">
                <h3>Vincular a Membro Existente (Opcional)</h3>
                <div className="input-group">
                  <label>Selecione um Membro</label>
                  <select
                    value={formData.membro_id}
                    onChange={(e) => handleMembroChange(e.target.value)}
                    className="input"
                  >
                    <option value="">-- Criar usuário sem vínculo --</option>
                    {membros.map((membro) => (
                      <option key={membro.id} value={membro.id}>
                        {membro.nome_completo}
                        {membro.professor_ebd ? ' (Professor EBD)' : ''}
                      </option>
                    ))}
                  </select>
                  <small className="help-text">
                    Se selecionar um membro, nome e email serão preenchidos automaticamente
                  </small>
                </div>
              </div>

              <div className="form-section">
                <h3>Dados do Usuário</h3>
                <div className="form-grid">
                  <div className="input-group">
                    <label>Nome Completo *</label>
                    <input
                      type="text"
                      value={formData.nome}
                      onChange={(e) => setFormData({ ...formData, nome: e.target.value })}
                      required
                      className="input"
                      disabled={!!formData.membro_id}
                    />
                  </div>

                  <div className="input-group">
                    <label>Username * (para login)</label>
                    <input
                      type="text"
                      value={formData.username}
                      onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                      required
                      className="input"
                      placeholder="usuario.nome"
                    />
                  </div>

                  <div className="input-group">
                    <label>Email</label>
                    <input
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      className="input"
                      disabled={!!formData.membro_id}
                    />
                  </div>

                  <div className="input-group">
                    <label>{editingUsuario ? 'Nova Senha (deixe vazio para manter)' : 'Senha *'}</label>
                    <input
                      type="password"
                      value={formData.senha}
                      onChange={(e) => setFormData({ ...formData, senha: e.target.value })}
                      required={!editingUsuario}
                      className="input"
                      placeholder={editingUsuario ? 'Digite para alterar' : 'Digite a senha'}
                    />
                  </div>

                  <div className="input-group">
                    <label>Tipo de Usuário *</label>
                    <select
                      value={formData.tipo_usuario}
                      onChange={(e) => setFormData({ ...formData, tipo_usuario: e.target.value })}
                      required
                      className="input"
                    >
                      {getTiposDisponiveis().map((tipo) => (
                        <option key={tipo.value} value={tipo.value}>
                          {tipo.label}
                        </option>
                      ))}
                    </select>
                    <small className="help-text">
                      {user.tipo === 'coordenador' && 'Você só pode criar Bibliotecários'}
                    </small>
                  </div>
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" onClick={resetForm} className="btn-cancel">
                  Cancelar
                </button>
                <button type="submit" className="btn-save">
                  {editingUsuario ? 'Atualizar' : 'Criar Usuário'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <style jsx>{`
        .page {
          padding: 24px;
          max-width: 1400px;
          margin: 0 auto;
        }

        .header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 24px;
        }

        h1 {
          font-size: 28px;
          color: #1B5E4E;
          margin-bottom: 4px;
        }

        .subtitle {
          color: #64748b;
          font-size: 14px;
        }

        .info-box {
          background: #e0f2fe;
          border: 1px solid #7dd3fc;
          border-radius: 12px;
          padding: 16px;
          margin-bottom: 24px;
          display: flex;
          gap: 12px;
          align-items: start;
        }

        .info-icon {
          width: 24px;
          height: 24px;
          stroke: #0284c7;
          flex-shrink: 0;
        }

        .hierarchy {
          font-size: 14px;
          color: #0c4a6e;
          margin-top: 4px;
        }

        .btn-add {
          background: linear-gradient(135deg, #1B5E4E 0%, #2B8A7B 100%);
          color: white;
          border: none;
          padding: 12px 24px;
          border-radius: 8px;
          font-weight: 600;
          cursor: pointer;
          display: flex;
          align-items: center;
          gap: 8px;
          transition: all 0.2s;
        }

        .btn-add:hover {
          transform: translateY(-2px);
          box-shadow: 0 4px 12px rgba(27, 94, 78, 0.3);
        }

        .icon {
          width: 20px;
          height: 20px;
        }

        .search-box {
          background: white;
          border-radius: 12px;
          padding: 12px 16px;
          display: flex;
          align-items: center;
          gap: 12px;
          margin-bottom: 24px;
          box-shadow: 0 1px 3px rgba(0,0,0,0.1);
        }

        .search-icon {
          width: 20px;
          height: 20px;
          stroke: #64748b;
        }

        .search-input {
          flex: 1;
          border: none;
          outline: none;
          font-size: 15px;
        }

        .table-container {
          background: white;
          border-radius: 12px;
          overflow: hidden;
          box-shadow: 0 1px 3px rgba(0,0,0,0.1);
        }

        .table {
          width: 100%;
          border-collapse: collapse;
        }

        th {
          background: #f8fafc;
          padding: 16px;
          text-align: left;
          font-weight: 600;
          color: #1B5E4E;
          font-size: 14px;
          border-bottom: 2px solid #e2e8f0;
        }

        td {
          padding: 16px;
          border-bottom: 1px solid #e2e8f0;
          font-size: 14px;
        }

        tr:hover {
          background: #f8fafc;
        }

        code {
          background: #f1f5f9;
          padding: 2px 8px;
          border-radius: 4px;
          font-family: 'Courier New', monospace;
          font-size: 13px;
        }

        .badge {
          display: inline-block;
          padding: 4px 12px;
          border-radius: 20px;
          font-size: 12px;
          font-weight: 600;
          margin-right: 4px;
        }

        .badge-admin {
          background: #fee2e2;
          color: #dc2626;
        }

        .badge-coordenador {
          background: #fef3c7;
          color: #d97706;
        }

        .badge-bibliotecario {
          background: #dbeafe;
          color: #2563eb;
        }

        .badge-membro {
          background: #e0e7ff;
          color: #6366f1;
        }

        .badge-ebd {
          background: #d1fae5;
          color: #059669;
        }

        .badge-active {
          background: #d1fae5;
          color: #059669;
        }

        .badge-inactive {
          background: #f1f5f9;
          color: #64748b;
        }

        .action-buttons {
          display: flex;
          gap: 8px;
        }

        .btn-icon {
          width: 32px;
          height: 32px;
          border: none;
          border-radius: 6px;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: all 0.2s;
        }

        .btn-icon svg {
          width: 18px;
          height: 18px;
        }

        .btn-edit {
          background: #2B8A7B;
          color: white;
        }

        .btn-edit:hover {
          background: #1B5E4E;
        }

        .btn-deactivate {
          background: #fca5a5;
          color: #dc2626;
        }

        .btn-deactivate:hover {
          background: #dc2626;
          color: white;
        }

        .btn-activate {
          background: #86efac;
          color: #059669;
        }

        .btn-activate:hover {
          background: #059669;
          color: white;
        }

        .modal {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: rgba(0,0,0,0.5);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 1000;
          padding: 20px;
        }

        .modal-content {
          background: white;
          border-radius: 12px;
          max-width: 700px;
          width: 100%;
          max-height: 90vh;
          overflow-y: auto;
        }

        .modal-content.large {
          max-width: 900px;
        }

        .modal-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 24px;
          border-bottom: 1px solid #e2e8f0;
        }

        .modal-header h2 {
          font-size: 24px;
          color: #1B5E4E;
        }

        .btn-close {
          background: none;
          border: none;
          font-size: 32px;
          color: #64748b;
          cursor: pointer;
          width: 32px;
          height: 32px;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 6px;
          transition: all 0.2s;
        }

        .btn-close:hover {
          background: #f1f5f9;
        }

        .form {
          padding: 24px;
          overflow-y: auto;
        }

        .form-section {
          margin-bottom: 32px;
          padding-bottom: 32px;
          border-bottom: 1px solid #e2e8f0;
        }

        .form-section:last-of-type {
          border-bottom: none;
        }

        .form-section h3 {
          font-size: 18px;
          color: #1B5E4E;
          margin-bottom: 16px;
        }

        .form-grid {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 20px;
        }

        .input-group {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }

        label {
          font-size: 14px;
          font-weight: 600;
          color: #1B5E4E;
        }

        .input,
        select {
          padding: 12px;
          border: 2px solid #e2e8f0;
          border-radius: 8px;
          font-size: 15px;
          transition: all 0.2s;
          outline: none;
          font-family: inherit;
        }

        .input:focus,
        select:focus {
          border-color: #2B8A7B;
          box-shadow: 0 0 0 3px rgba(43, 138, 123, 0.1);
        }

        .input:disabled {
          background: #f8fafc;
          cursor: not-allowed;
        }

        .help-text {
          font-size: 12px;
          color: #64748b;
          font-style: italic;
        }

        .modal-footer {
          display: flex;
          gap: 12px;
          justify-content: flex-end;
          padding-top: 24px;
          border-top: 1px solid #e2e8f0;
        }

        .btn-cancel {
          padding: 12px 24px;
          border: 2px solid #e2e8f0;
          background: white;
          color: #64748b;
          border-radius: 8px;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.2s;
        }

        .btn-cancel:hover {
          background: #f8fafc;
        }

        .btn-save {
          padding: 12px 24px;
          background: linear-gradient(135deg, #1B5E4E 0%, #2B8A7B 100%);
          color: white;
          border: none;
          border-radius: 8px;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.2s;
        }

        .btn-save:hover {
          transform: translateY(-2px);
          box-shadow: 0 4px 12px rgba(27, 94, 78, 0.3);
        }

        .loading {
          text-align: center;
          padding: 48px;
          color: #64748b;
        }

        .error-page {
          text-align: center;
          padding: 64px 24px;
        }

        .error-page h1 {
          color: #dc2626;
          margin-bottom: 16px;
        }

        @media (max-width: 768px) {
          .form-grid {
            grid-template-columns: 1fr;
          }

          .action-buttons {
            flex-direction: column;
          }
        }
      `}</style>
    </div>
  );
};

export default Usuarios;

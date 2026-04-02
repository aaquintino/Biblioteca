
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { forgotPassword } from '../services/api';

const Login = () => {
  const [username, setUsername] = useState('');
  const [senha, setSenha] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showForgot, setShowForgot] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotError, setForgotError] = useState('');
  const [forgotSuccess, setForgotSuccess] = useState('');
  const [forgotPreviewLink, setForgotPreviewLink] = useState('');

  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const result = await login(username, senha);
      if (result.success) {
        navigate('/dashboard');
      } else {
        setError(result.error || 'Erro ao fazer login');
      }
    } catch (err) {
      setError('Usuário ou senha inválidos');
    } finally {
      setLoading(false);
    }
  };

  const openForgotPassword = () => {
    setShowForgot(true);
    setForgotError('');
    setForgotSuccess('');
    setForgotPreviewLink('');
  };

  const closeForgotPassword = () => {
    setShowForgot(false);
    setForgotError('');
    setForgotSuccess('');
    setForgotPreviewLink('');
    setForgotEmail('');
  };

  const handleForgotPassword = async (e) => {
    e.preventDefault();
    setForgotError('');
    setForgotSuccess('');
    setForgotPreviewLink('');
    setForgotLoading(true);

    try {
      const response = await forgotPassword(forgotEmail);
      setForgotSuccess(response.message || 'Se existir um usuário com este e-mail, enviaremos as instruções.');
      if (response.reset_link_preview) {
        setForgotPreviewLink(response.reset_link_preview);
      }
    } catch (err) {
      setForgotError(err.response?.data?.error || 'Não foi possível processar a recuperação de senha.');
    } finally {
      setForgotLoading(false);
    }
  };

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <div style={styles.header}>
          <img src="/logo-ipbgv.png" alt="Biblioteca IPB GV" style={styles.logo} />
          <h1 style={styles.title}>Biblioteca IPB GV</h1>
          <p style={styles.subtitle}>Sistema de Gestão do Acervo</p>
        </div>

        <form onSubmit={handleSubmit} style={styles.form}>
          {error && <div style={styles.error}>{error}</div>}

          <div style={styles.inputGroup}>
            <label style={styles.label}>Usuário</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              style={styles.input}
              placeholder="Digite seu usuário"
            />
          </div>

          <div style={styles.inputGroup}>
            <label style={styles.label}>Senha</label>
            <input
              type="password"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              required
              style={styles.input}
              placeholder="Digite sua senha"
            />
          </div>

          <div style={styles.actionsRow}>
            <button type="button" onClick={openForgotPassword} style={styles.linkButton}>
              Esqueceu sua senha?
            </button>
          </div>

          <button type="submit" disabled={loading} style={styles.button}>
            {loading ? 'Entrando...' : 'Entrar'}
          </button>
        </form>
      </div>

      {showForgot && (
        <div style={styles.modalOverlay} onClick={closeForgotPassword}>
          <div style={styles.modal} onClick={(e) => e.stopPropagation()}>
            <div style={styles.modalHeader}>
              <div>
                <h2 style={styles.modalTitle}>Recuperar senha</h2>
                <p style={styles.modalSubtitle}>Informe o e-mail cadastrado para receber o link de redefinição.</p>
              </div>
              <button type="button" onClick={closeForgotPassword} style={styles.closeButton}>×</button>
            </div>

            <form onSubmit={handleForgotPassword} style={styles.modalForm}>
              {forgotError && <div style={styles.error}>{forgotError}</div>}
              {forgotSuccess && <div style={styles.success}>{forgotSuccess}</div>}

              <div style={styles.inputGroup}>
                <label style={styles.label}>E-mail cadastrado</label>
                <input
                  type="email"
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  required
                  style={styles.input}
                  placeholder="usuario@dominio.com"
                />
              </div>

              {forgotPreviewLink && (
                <div style={styles.previewBox}>
                  <strong>Link de teste (ambiente sem SMTP):</strong><br />
                  <a href={forgotPreviewLink} target="_blank" rel="noreferrer" style={styles.previewLink}>
                    {forgotPreviewLink}
                  </a>
                </div>
              )}

              <div style={styles.modalActions}>
                <button type="button" onClick={closeForgotPassword} style={styles.secondaryButton}>
                  Cancelar
                </button>
                <button type="submit" disabled={forgotLoading} style={styles.button}>
                  {forgotLoading ? 'Enviando...' : 'Enviar link'}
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
  container: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: '100vh',
    background: 'linear-gradient(135deg, #0f3f36 0%, #1B5E4E 45%, #2B8A7B 100%)',
    padding: '20px'
  },
  card: {
    background: 'white',
    borderRadius: '18px',
    padding: '40px',
    width: '100%',
    maxWidth: '460px',
    boxShadow: '0 24px 70px rgba(0,0,0,0.22)'
  },
  header: { textAlign: 'center', marginBottom: '28px' },
  logo: {
    width: '180px',
    height: 'auto',
    objectFit: 'contain',
    display: 'block',
    margin: '0 auto 18px'
  },
  title: { fontSize: '28px', fontWeight: '700', color: '#1B5E4E', marginBottom: '6px' },
  subtitle: { color: '#64748b', fontSize: '14px' },
  form: { display: 'flex', flexDirection: 'column', gap: '18px' },
  inputGroup: { display: 'flex', flexDirection: 'column', gap: '8px' },
  label: { fontSize: '14px', fontWeight: '600', color: '#1B5E4E' },
  input: { padding: '12px', border: '2px solid #e2e8f0', borderRadius: '8px', fontSize: '15px', outline: 'none' },
  button: { background: 'linear-gradient(135deg, #1B5E4E 0%, #2B8A7B 100%)', color: 'white', border: 'none', padding: '14px', borderRadius: '10px', fontSize: '16px', fontWeight: '600', cursor: 'pointer', marginTop: '6px' },
  secondaryButton: { background: '#fff', color: '#0f172a', border: '1px solid #cbd5e1', padding: '14px', borderRadius: '10px', fontSize: '16px', fontWeight: '600', cursor: 'pointer', minWidth: '120px' },
  error: { background: '#fee2e2', color: '#dc2626', padding: '12px', borderRadius: '8px', fontSize: '14px', textAlign: 'center' },
  success: { background: '#dcfce7', color: '#166534', padding: '12px', borderRadius: '8px', fontSize: '14px', textAlign: 'center' },
  actionsRow: { display: 'flex', justifyContent: 'flex-end', marginTop: '-4px' },
  linkButton: { background: 'transparent', border: 'none', color: '#1B5E4E', fontWeight: '600', cursor: 'pointer', padding: 0, fontSize: '14px' },
  modalOverlay: { position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px', zIndex: 9999 },
  modal: { width: '100%', maxWidth: '520px', background: '#fff', borderRadius: '18px', boxShadow: '0 24px 70px rgba(0,0,0,0.22)', padding: '24px' },
  modalHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '16px', marginBottom: '18px' },
  modalTitle: { margin: 0, color: '#1B5E4E', fontSize: '24px' },
  modalSubtitle: { margin: '6px 0 0', color: '#64748b', fontSize: '14px', lineHeight: 1.5 },
  closeButton: { background: 'transparent', border: 'none', fontSize: '28px', color: '#64748b', cursor: 'pointer', lineHeight: 1 },
  modalForm: { display: 'flex', flexDirection: 'column', gap: '18px' },
  modalActions: { display: 'flex', gap: '12px', justifyContent: 'flex-end', alignItems: 'center' },
  previewBox: { background: '#fff7ed', border: '1px solid #fdba74', color: '#9a3412', padding: '12px', borderRadius: '10px', fontSize: '14px', lineHeight: 1.6 },
  previewLink: { color: '#9a3412', wordBreak: 'break-all' }
};

export default Login;

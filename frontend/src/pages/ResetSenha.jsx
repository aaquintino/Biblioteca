
import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { resetPassword, validateResetToken } from '../services/api';

const ResetSenha = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = useMemo(() => searchParams.get('token') || '', [searchParams]);

  const [loading, setLoading] = useState(true);
  const [valid, setValid] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [userInfo, setUserInfo] = useState(null);
  const [form, setForm] = useState({ senha: '', confirmarSenha: '' });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const run = async () => {
      if (!token) {
        setError('Link inválido. O token de recuperação não foi informado.');
        setLoading(false);
        return;
      }

      try {
        const result = await validateResetToken(token);
        if (result.valid) {
          setValid(true);
          setUserInfo({ nome: result.nome, email: result.email });
          setError('');
        } else {
          setValid(false);
          setError(result.error || 'Este link não é válido.');
        }
      } catch (err) {
        setValid(false);
        setError(err.response?.data?.error || 'Não foi possível validar o link de recuperação.');
      } finally {
        setLoading(false);
      }
    };

    run();
  }, [token]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (form.senha.trim().length < 6) {
      setError('A nova senha deve ter pelo menos 6 caracteres.');
      return;
    }

    if (form.senha !== form.confirmarSenha) {
      setError('A confirmação de senha não confere.');
      return;
    }

    setSaving(true);
    try {
      const result = await resetPassword({
        token,
        senha: form.senha,
        confirmarSenha: form.confirmarSenha
      });
      setSuccess(result.message || 'Senha redefinida com sucesso.');
      setTimeout(() => navigate('/'), 1600);
    } catch (err) {
      setError(err.response?.data?.error || 'Não foi possível redefinir a senha.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <div style={styles.header}>
          <img src="/logo-ipbgv.png" alt="Biblioteca IPB GV" style={styles.logo} />
          <h1 style={styles.title}>Redefinir senha</h1>
          <p style={styles.subtitle}>Use o link enviado para o seu e-mail cadastrado.</p>
        </div>

        {loading ? (
          <div style={styles.infoBox}>Validando seu link de recuperação...</div>
        ) : !valid ? (
          <>
            <div style={styles.error}>{error}</div>
            <Link to="/" style={styles.linkButton}>Voltar para o login</Link>
          </>
        ) : (
          <form onSubmit={handleSubmit} style={styles.form}>
            {userInfo && (
              <div style={styles.infoBox}>
                Recuperação para <strong>{userInfo.nome || 'usuário'}</strong><br />
                <span style={{ color: '#475569' }}>{userInfo.email}</span>
              </div>
            )}

            {error && <div style={styles.error}>{error}</div>}
            {success && <div style={styles.success}>{success}</div>}

            <div style={styles.inputGroup}>
              <label style={styles.label}>Nova senha</label>
              <input
                type="password"
                value={form.senha}
                onChange={(e) => setForm((old) => ({ ...old, senha: e.target.value }))}
                required
                style={styles.input}
                placeholder="Digite a nova senha"
              />
            </div>

            <div style={styles.inputGroup}>
              <label style={styles.label}>Confirmar nova senha</label>
              <input
                type="password"
                value={form.confirmarSenha}
                onChange={(e) => setForm((old) => ({ ...old, confirmarSenha: e.target.value }))}
                required
                style={styles.input}
                placeholder="Digite novamente"
              />
            </div>

            <button type="submit" disabled={saving} style={styles.button}>
              {saving ? 'Salvando...' : 'Redefinir senha'}
            </button>

            <Link to="/" style={styles.secondaryLink}>Voltar para o login</Link>
          </form>
        )}
      </div>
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
  error: { background: '#fee2e2', color: '#dc2626', padding: '12px', borderRadius: '8px', fontSize: '14px', textAlign: 'center' },
  success: { background: '#dcfce7', color: '#166534', padding: '12px', borderRadius: '8px', fontSize: '14px', textAlign: 'center' },
  infoBox: { background: '#f8fafc', border: '1px solid #e2e8f0', color: '#0f172a', padding: '14px', borderRadius: '10px', fontSize: '14px', lineHeight: 1.6, textAlign: 'center' },
  linkButton: { display: 'inline-block', width: '100%', boxSizing: 'border-box', textAlign: 'center', marginTop: '16px', textDecoration: 'none', background: '#1B5E4E', color: '#fff', borderRadius: '10px', padding: '12px 16px', fontWeight: '600' },
  secondaryLink: { textAlign: 'center', color: '#1B5E4E', textDecoration: 'none', fontWeight: '600' }
};

export default ResetSenha;

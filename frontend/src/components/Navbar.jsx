import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const Navbar = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const isActive = (path) => location.pathname === path;
  const canManageUsers = ['admin', 'coordenador'].includes(user?.tipo);
  const canViewReports = ['admin', 'coordenador'].includes(user?.tipo);

  return (
    <nav style={styles.navbar}>
      <div style={styles.container}>
        <div style={styles.brand}>
          <img src="/logo-ipbgv.png" alt="Biblioteca IPB GV" style={styles.logo} />
          <div>
            <div style={styles.logoText}>Biblioteca IPB GV</div>
            <div style={styles.logoSubtext}>Acervo e circulação</div>
          </div>
        </div>

        <div style={styles.menu}>
          <Link to="/dashboard" style={{ ...styles.menuItem, ...(isActive('/dashboard') ? styles.menuItemActive : {}) }}>Dashboard</Link>
          <Link to="/livros" style={{ ...styles.menuItem, ...(isActive('/livros') ? styles.menuItemActive : {}) }}>Livros</Link>
          <Link to="/autores" style={{ ...styles.menuItem, ...(isActive('/autores') ? styles.menuItemActive : {}) }}>Autores</Link>
          <Link to="/editoras" style={{ ...styles.menuItem, ...(isActive('/editoras') ? styles.menuItemActive : {}) }}>Editoras</Link>
          <Link to="/categorias" style={{ ...styles.menuItem, ...(isActive('/categorias') ? styles.menuItemActive : {}) }}>Categorias</Link>
          <Link to="/emprestimos" style={{ ...styles.menuItem, ...(isActive('/emprestimos') ? styles.menuItemActive : {}) }}>Empréstimos</Link>
          <Link to="/membros" style={{ ...styles.menuItem, ...(isActive('/membros') ? styles.menuItemActive : {}) }}>Membros</Link>
          {canViewReports && <Link to="/relatorios" style={{ ...styles.menuItem, ...(isActive('/relatorios') ? styles.menuItemActive : {}) }}>Relatórios</Link>}
          {canManageUsers && <Link to="/usuarios" style={{ ...styles.menuItem, ...(isActive('/usuarios') ? styles.menuItemActive : {}) }}>Usuários</Link>}
        </div>

        <div style={styles.userSection}>
          <div style={styles.userInfo}>
            <span style={styles.userName}>{user?.nome || 'Usuário'}</span>
            <span style={styles.userType}>{user?.tipo || ''}</span>
          </div>
          <button onClick={handleLogout} style={styles.logoutBtn}>Sair</button>
        </div>
      </div>
    </nav>
  );
};

const styles = {
  navbar: { background: 'white', borderBottom: '1px solid #e2e8f0', position: 'sticky', top: 0, zIndex: 20 },
  container: { maxWidth: '1600px', margin: '0 auto', padding: '0 24px', display: 'flex', alignItems: 'center', gap: '24px', minHeight: '72px' },
  brand: { display: 'flex', alignItems: 'center', gap: '12px', minWidth: '240px' },
  logo: { width: '52px', height: 'auto', objectFit: 'contain' },
  logoText: { fontSize: '18px', fontWeight: '700', color: '#1B5E4E', lineHeight: 1.1 },
  logoSubtext: { fontSize: '12px', color: '#64748b', marginTop: '2px' },
  menu: { display: 'flex', gap: '8px', flex: 1, flexWrap: 'wrap', padding: '10px 0' },
  menuItem: { padding: '10px 16px', borderRadius: '8px', color: '#64748b', textDecoration: 'none', fontWeight: 500 },
  menuItemActive: { background: 'linear-gradient(135deg,#1B5E4E,#2B8A7B)', color: '#fff' },
  userSection: { display: 'flex', alignItems: 'center', gap: '12px' },
  userInfo: { display: 'flex', flexDirection: 'column', alignItems: 'flex-end' },
  userName: { fontWeight: 600, color: '#0f172a' },
  userType: { fontSize: '12px', color: '#64748b', textTransform: 'capitalize' },
  logoutBtn: { border: '1px solid #e2e8f0', borderRadius: '8px', padding: '8px 16px', cursor: 'pointer', background: '#fff' }
};

export default Navbar;

import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const Navbar = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [menuAberto, setMenuAberto] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const isActive = (path) => location.pathname === path;
  const canManageUsers = ['admin', 'coordenador'].includes(user?.tipo);
  const canViewReports = ['admin', 'coordenador'].includes(user?.tipo);

  const links = [
    { to: '/dashboard', label: 'Dashboard' },
    { to: '/livros', label: 'Livros' },
    { to: '/autores', label: 'Autores' },
    { to: '/editoras', label: 'Editoras' },
    { to: '/categorias', label: 'Categorias' },
    { to: '/emprestimos', label: 'Empréstimos' },
    { to: '/membros', label: 'Membros' },
    ...(canViewReports ? [{ to: '/relatorios', label: 'Relatórios' }] : []),
    ...(canManageUsers ? [{ to: '/usuarios', label: 'Usuários' }] : []),
  ];

  return (
    <>
      <style>{`
        .nb-menu { display: flex; gap: 8px; flex: 1; flex-wrap: wrap; padding: 10px 0; }
        .nb-user-section { display: flex; align-items: center; gap: 12px; }
        .nb-hamburger { display: none; }
        .nb-mobile-menu { display: none; }

        @media (max-width: 900px) {
          .nb-menu { display: none !important; }
          .nb-user-section { display: none !important; }
          .nb-hamburger { display: flex !important; }
          .nb-mobile-menu.aberto { display: flex !important; }
        }
      `}</style>

      <nav style={styles.navbar}>
        <div style={styles.container}>
          {/* Logo / Brand */}
          <div style={styles.brand}>
            <img src="/logo-ipbgv.png" alt="Biblioteca IPB GV" style={styles.logo} />
            <div>
              <div style={styles.logoText}>Biblioteca IPB GV</div>
              <div style={styles.logoSubtext}>Acervo e circulação</div>
            </div>
          </div>

          {/* Menu desktop */}
          <div className="nb-menu">
            {links.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                style={{ ...styles.menuItem, ...(isActive(link.to) ? styles.menuItemActive : {}) }}
              >
                {link.label}
              </Link>
            ))}
          </div>

          {/* Usuário e logout (desktop) */}
          <div className="nb-user-section">
            <div style={styles.userInfo}>
              <span style={styles.userName}>{user?.nome || 'Usuário'}</span>
              <span style={styles.userType}>{user?.tipo || ''}</span>
            </div>
            <button onClick={handleLogout} style={styles.logoutBtn}>Sair</button>
          </div>

          {/* Botão hambúrguer (mobile) */}
          <button
            className="nb-hamburger"
            onClick={() => setMenuAberto(!menuAberto)}
            style={styles.hamburger}
            aria-label="Abrir menu"
          >
            <span style={styles.hambLine} />
            <span style={styles.hambLine} />
            <span style={styles.hambLine} />
          </button>
        </div>

        {/* Menu mobile expandido */}
        <div className={`nb-mobile-menu${menuAberto ? ' aberto' : ''}`} style={styles.mobileMenu}>
          {links.map((link) => (
            <Link
              key={link.to}
              to={link.to}
              style={{ ...styles.mobileMenuItem, ...(isActive(link.to) ? styles.mobileMenuItemActive : {}) }}
              onClick={() => setMenuAberto(false)}
            >
              {link.label}
            </Link>
          ))}
          <div style={styles.mobileDivider} />
          <div style={styles.mobileUserInfoRow}>
            <span style={styles.userName}>{user?.nome || 'Usuário'}</span>
            <span style={styles.userType}>{user?.tipo || ''}</span>
          </div>
          <button onClick={handleLogout} style={styles.mobileLogoutBtn}>Sair</button>
        </div>
      </nav>
    </>
  );
};

const styles = {
  navbar: { background: 'white', borderBottom: '1px solid #e2e8f0', position: 'sticky', top: 0, zIndex: 20 },
  container: { maxWidth: '1600px', margin: '0 auto', padding: '0 24px', display: 'flex', alignItems: 'center', gap: '24px', minHeight: '72px' },
  brand: { display: 'flex', alignItems: 'center', gap: '12px', minWidth: '200px' },
  logo: { width: '52px', height: 'auto', objectFit: 'contain' },
  logoText: { fontSize: '18px', fontWeight: '700', color: '#1B5E4E', lineHeight: 1.1 },
  logoSubtext: { fontSize: '12px', color: '#64748b', marginTop: '2px' },
  menuItem: { padding: '10px 16px', borderRadius: '8px', color: '#64748b', textDecoration: 'none', fontWeight: 500, whiteSpace: 'nowrap' },
  menuItemActive: { background: 'linear-gradient(135deg,#1B5E4E,#2B8A7B)', color: '#fff' },
  userInfo: { display: 'flex', flexDirection: 'column', alignItems: 'flex-end' },
  userName: { fontWeight: 600, color: '#0f172a' },
  userType: { fontSize: '12px', color: '#64748b', textTransform: 'capitalize' },
  logoutBtn: { border: '1px solid #e2e8f0', borderRadius: '8px', padding: '8px 16px', cursor: 'pointer', background: '#fff' },
  hamburger: { flexDirection: 'column', gap: '5px', background: 'none', border: 'none', cursor: 'pointer', marginLeft: 'auto', padding: '8px' },
  hambLine: { display: 'block', width: '24px', height: '2px', background: '#1B5E4E', borderRadius: '2px' },
  mobileMenu: { flexDirection: 'column', gap: '4px', background: 'white', borderTop: '1px solid #e2e8f0', padding: '12px 24px 20px' },
  mobileMenuItem: { padding: '12px 16px', borderRadius: '8px', color: '#64748b', textDecoration: 'none', fontWeight: 500, fontSize: '15px' },
  mobileMenuItemActive: { background: 'linear-gradient(135deg,#1B5E4E,#2B8A7B)', color: '#fff' },
  mobileDivider: { height: '1px', background: '#e2e8f0', margin: '8px 0' },
  mobileUserInfoRow: { display: 'flex', gap: '8px', alignItems: 'baseline', padding: '8px 16px' },
  mobileLogoutBtn: { border: '1px solid #e2e8f0', borderRadius: '8px', padding: '10px 16px', cursor: 'pointer', background: '#fff', textAlign: 'left', fontSize: '15px', marginTop: '4px', width: '100%' },
};

export default Navbar;

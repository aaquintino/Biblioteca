
import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import Navbar from './components/Navbar';

import Login from './pages/Login';
import ResetSenha from './pages/ResetSenha';
import Dashboard from './pages/Dashboard';
import Livros from './pages/Livros';
import Autores from './pages/Autores';
import Editoras from './pages/Editoras';
import Categorias from './pages/Categorias';
import Membros from './pages/Membros';
import Usuarios from './pages/Usuarios';
import Emprestimos from './pages/Emprestimos';
import Relatorios from './pages/Relatorios';

const PrivateRoute = ({ children }) => {
  const token = localStorage.getItem('token');
  return token ? children : <Navigate to="/" />;
};

function App() {
  return (
    <AuthProvider>
      <Router>
        <Routes>
          <Route path="/" element={<Login />} />
          <Route path="/redefinir-senha" element={<ResetSenha />} />

          <Route
            path="/*"
            element={
              <PrivateRoute>
                <div style={{ minHeight: '100vh', background: '#f8fafc' }}>
                  <Navbar />
                  <div className="content">
                    <Routes>
                      <Route path="/dashboard" element={<Dashboard />} />
                      <Route path="/livros" element={<Livros />} />
                      <Route path="/autores" element={<Autores />} />
                      <Route path="/editoras" element={<Editoras />} />
                      <Route path="/categorias" element={<Categorias />} />
                      <Route path="/emprestimos" element={<Emprestimos />} />
                      <Route path="/membros" element={<Membros />} />
                      <Route path="/usuarios" element={<Usuarios />} />
                      <Route path="/relatorios" element={<Relatorios />} />
                    </Routes>
                  </div>
                </div>
              </PrivateRoute>
            }
          />
        </Routes>
      </Router>
    </AuthProvider>
  );
}

export default App;

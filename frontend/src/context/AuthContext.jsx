import React, { createContext, useState, useContext, useEffect } from 'react';
import { login as apiLogin } from '../services/api';

const AuthContext = createContext({});

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Recuperar usuário do localStorage
    const usuarioSalvo = localStorage.getItem('usuario');
    const tokenSalvo = localStorage.getItem('token');
    
    if (usuarioSalvo && tokenSalvo) {
      setUsuario(JSON.parse(usuarioSalvo));
    }
    setLoading(false);
  }, []);

  const login = async (username, senha) => {
    try {
      const response = await apiLogin(username, senha);
      
      if (response.success) {
        setUsuario(response.usuario);
        localStorage.setItem('usuario', JSON.stringify(response.usuario));
        localStorage.setItem('token', response.token);
        return { success: true };
      }
      
      return { success: false, error: 'Erro ao fazer login' };
    } catch (error) {
      console.error('Erro no login:', error);
      return { 
        success: false, 
        error: error.response?.data?.error || 'Erro ao conectar com o servidor' 
      };
    }
  };

  const logout = () => {
    setUsuario(null);
    localStorage.removeItem('usuario');
    localStorage.removeItem('token');
  };

  // ✅ CORREÇÃO: Adicionar alias "user" para compatibilidade
  const value = {
    usuario,           // Nome original
    user: usuario,     // ✅ Alias para compatibilidade com Navbar
    login,
    logout,
    loading
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth deve ser usado dentro de AuthProvider');
  }
  return context;
}

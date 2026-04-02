
import axios from 'axios';

const api = axios.create({
  baseURL: process.env.REACT_APP_API_URL || 'http://localhost:5000/api'
});

// Adiciona o token JWT em todas as requisições
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Redireciona para o login automaticamente quando o token expirar (401)
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('usuario');
      window.location.href = '/';
    }
    return Promise.reject(error);
  }
);

export const login = async (username, senha) => {
  const response = await api.post('/auth/login', { username, senha });
  return response.data;
};

export const forgotPassword = async (email) => {
  const response = await api.post('/auth/esqueci-senha', { email });
  return response.data;
};

export const validateResetToken = async (token) => {
  const response = await api.get('/auth/validar-reset-token', { params: { token } });
  return response.data;
};

export const resetPassword = async ({ token, senha, confirmarSenha }) => {
  const response = await api.post('/auth/redefinir-senha', { token, senha, confirmarSenha });
  return response.data;
};

export default api;

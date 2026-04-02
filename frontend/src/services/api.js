
import axios from 'axios';

const api = axios.create({
  baseURL: 'http://localhost:5000/api'
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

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

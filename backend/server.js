const express = require('express');
const cors = require('cors');
require('dotenv').config();

const authRoutes = require('./routes/auth');
const autoresRoutes = require('./routes/autores');
const editorasRoutes = require('./routes/editoras');
const categoriasRoutes = require('./routes/categorias');
const livrosRoutes = require('./routes/livros');
const dashboardRoutes = require('./routes/dashboard');
const membrosRoutes = require('./routes/membros');
const usuariosRoutes = require('./routes/usuarios');
const emprestimosRoutes = require('./routes/emprestimos');
const reservasRoutes = require('./routes/reservas');
const isbnRoutes = require('./routes/isbn');
const exportacaoRoutes = require('./routes/exportacao');
const exemplaresRoutes = require('./routes/exemplares');
const ocorrenciasRoutes = require('./routes/ocorrencias');

const auth = require('./middleware/auth');

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

if (process.env.NODE_ENV !== 'production') {
  app.use((req, res, next) => {
    console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
    next();
  });
}

app.use('/api/auth', authRoutes);
app.use('/api/autores', auth, autoresRoutes);
app.use('/api/editoras', auth, editorasRoutes);
app.use('/api/categorias', auth, categoriasRoutes);
app.use('/api/livros', auth, livrosRoutes);
app.use('/api/exemplares', auth, exemplaresRoutes);
app.use('/api/ocorrencias', auth, ocorrenciasRoutes);
app.use('/api/dashboard', auth, dashboardRoutes);
app.use('/api/membros', auth, membrosRoutes);
app.use('/api/usuarios', auth, usuariosRoutes);
app.use('/api/emprestimos', auth, emprestimosRoutes);
app.use('/api/reservas', auth, reservasRoutes);
app.use('/api/isbn', auth, isbnRoutes);
app.use('/api/export', auth, exportacaoRoutes);

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    message: 'Biblioteca IPB Backend rodando!',
    version: '5.0.0'
  });
});

app.use('*', (req, res) => {
  res.status(404).json({ error: 'Rota não encontrada' });
});

app.use((error, req, res, next) => {
  console.error('Erro:', error);
  res.status(500).json({
    error: 'Erro interno do servidor',
    message: process.env.NODE_ENV === 'production' ? 'Erro no servidor' : error.message
  });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log('╔══════════════════════════════════════════════╗');
  console.log('║  🚀 BIBLIOTECA IPB - BACKEND RODANDO!       ║');
  console.log('╠══════════════════════════════════════════════╣');
  console.log(`║  📍 Servidor: http://localhost:${PORT}           ║`);
  console.log(`║  📚 API: http://localhost:${PORT}/api           ║`);
  console.log(`║  💚 Status: http://localhost:${PORT}/api/health ║`);
  console.log('╚══════════════════════════════════════════════╝');
});

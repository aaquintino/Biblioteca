const express = require('express');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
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

// ============================================================
// CORS — apenas origens permitidas
// ============================================================
const allowedOrigins = [
  'http://localhost:3000',
  process.env.FRONTEND_URL
].filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    // Permite requests sem origin (ex: Postman, curl) em desenvolvimento
    if (!origin && process.env.NODE_ENV !== 'production') return callback(null, true);
    if (allowedOrigins.includes(origin)) return callback(null, true);
    callback(new Error('Origem não permitida pelo CORS'));
  },
  credentials: true
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ============================================================
// Rate limiting geral — 100 req/min por IP
// ============================================================
const limiterGeral = rateLimit({
  windowMs: 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Muitas requisições. Tente novamente em breve.' }
});

// Rate limiting para login — 10 tentativas/15min por IP
const limiterLogin = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Muitas tentativas de login. Tente novamente em 15 minutos.' }
});

app.use(limiterGeral);

// ============================================================
// Log de requisições (apenas em desenvolvimento)
// ============================================================
if (process.env.NODE_ENV !== 'production') {
  app.use((req, res, next) => {
    console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
    next();
  });
}

// ============================================================
// Rotas públicas
// ============================================================
app.use('/api/auth/login', limiterLogin);
app.use('/api/auth', authRoutes);

// ============================================================
// Rotas protegidas
// ============================================================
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

// ============================================================
// Health check
// ============================================================
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    message: 'Biblioteca IPB Backend rodando!',
    version: '5.1.0'
  });
});

// ============================================================
// 404
// ============================================================
app.use('*', (req, res) => {
  res.status(404).json({ error: 'Rota não encontrada' });
});

// ============================================================
// Error handler global
// ============================================================
app.use((error, req, res, next) => {
  console.error('Erro:', error);
  res.status(500).json({
    error: 'Erro interno do servidor',
    message: process.env.NODE_ENV === 'production' ? 'Erro no servidor' : error.message
  });
});

// ============================================================
// Iniciar servidor
// ============================================================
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

/**
 * Express application setup.
 * Mounts all middleware and route handlers.
 * Includes security headers (helmet), compression, and rate limiting.
 */

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const requestLogger = require('./middleware/requestLogger');
const errorHandler = require('./middleware/errorHandler');

// Route modules
const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const transactionRoutes = require('./routes/transactions');
const budgetRoutes = require('./routes/budgets');
const alertRoutes = require('./routes/alerts');
const dashboardRoutes = require('./routes/dashboard');
const sharedExpenseRoutes = require('./routes/sharedExpenses');

const app = express();

// ─── Security Middleware ───────────────────────────────────────────────
app.use(helmet());           // Sets security headers (X-Frame-Options, CSP, etc.)
app.use(compression());      // Gzip responses

// ─── Global Middleware ─────────────────────────────────────────────────
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(requestLogger);

// ─── Rate Limiting for Auth Routes ─────────────────────────────────────
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,   // 15-minute window
  max: 20,                     // 20 attempts per window per IP
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts, please try again later', status: 429 },
});

// ─── Health Check ──────────────────────────────────────────────────────
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ─── API Routes ────────────────────────────────────────────────────────
app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/budgets', budgetRoutes);
app.use('/api/alerts', alertRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/shared-expenses', sharedExpenseRoutes);

// ─── 404 Handler ───────────────────────────────────────────────────────
app.use((_req, res) => {
  res.status(404).json({ error: 'Endpoint not found', status: 404 });
});

// ─── Error Handler (must be last) ─────────────────────────────────────
app.use(errorHandler);

module.exports = app;

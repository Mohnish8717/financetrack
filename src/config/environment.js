/**
 * Environment configuration.
 * Loads .env vars with sensible defaults for local development.
 */

const path = require('path');

// Load .env from project root (dotenv is optional)
try { require('dotenv').config(); } catch (_) { /* dotenv not installed — use process.env directly */ }

// Manual .env loading fallback when dotenv is not available
const fs = require('fs');
const envPath = require('path').resolve(__dirname, '..', '..', '.env');
if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, 'utf-8').split('\n');
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx > 0) {
      const key = trimmed.slice(0, eqIdx).trim();
      const val = trimmed.slice(eqIdx + 1).trim();
      if (!process.env[key]) process.env[key] = val;
    }
  }
}

const DEFAULT_SECRET = 'dev-secret-key-change-in-production';

const env = {
  PORT: parseInt(process.env.PORT, 10) || 3000,
  NODE_ENV: process.env.NODE_ENV || 'development',

  // JWT
  JWT_SECRET: process.env.JWT_SECRET || DEFAULT_SECRET,
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',

  // Database
  DB_PATH: process.env.DB_PATH || path.join(__dirname, '..', '..', 'data', 'finance.db'),

  // Alert defaults
  LOW_BALANCE_THRESHOLD: parseFloat(process.env.LOW_BALANCE_THRESHOLD) || 500,
  ANOMALY_MULTIPLIER: parseFloat(process.env.ANOMALY_MULTIPLIER) || 1.5,
};

// SECURITY: Fail to start in production if JWT_SECRET is not explicitly set
if (env.NODE_ENV === 'production' && env.JWT_SECRET === DEFAULT_SECRET) {
  throw new Error(
    'FATAL: JWT_SECRET must be set to a strong, unique value in production. ' +
    'Do not use the default secret. Set JWT_SECRET in your environment variables.',
  );
}

module.exports = env;

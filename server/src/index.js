const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const config = require('./config');
const db = require('./db');

const authRoutes = require('./routes/auth');
const eventsRoutes = require('./routes/events');
const registrationsRoutes = require('./routes/registrations');
const teamsRoutes = require('./routes/teams');

const app = express();

// Trust proxy when hosted on Vercel / reverse proxies
app.set('trust proxy', 1);

const allowedOrigins = config.clientOrigin
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      // Allow same-origin requests, server-to-server, and Vercel preview/prod domains
      if (!origin) return callback(null, true);
      if (allowedOrigins.includes(origin)) return callback(null, true);
      if (!config.isProduction && /^https?:\/\/localhost(:\d+)?$/.test(origin)) {
        return callback(null, true);
      }
      if (process.env.VERCEL_URL && origin === `https://${process.env.VERCEL_URL}`) {
        return callback(null, true);
      }
      if (
        process.env.VERCEL_PROJECT_PRODUCTION_URL &&
        origin === `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      ) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
  })
);

app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

// Lazy DB initialization middleware (safe for both long-running Node & serverless cold starts)
let initPromise = null;
function ensureInitialized() {
  if (!initPromise) {
    initPromise = db.init().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

// Health check (reports database connectivity without leaking secrets)
app.get('/api/health', async (_req, res) => {
  try {
    await ensureInitialized();
    res.json({
      status: 'ok',
      service: 'eventx-api',
      database: db.mode,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    console.error('[EventX Health Check Error]', err);
    res.status(503).json({
      status: 'error',
      service: 'eventx-api',
      database: db.mode,
      error: err.isConfigError ? err.message : 'Database initialization failed.',
      timestamp: new Date().toISOString(),
    });
  }
});

app.use(async (_req, _res, next) => {
  try {
    await ensureInitialized();
    next();
  } catch (err) {
    next(err);
  }
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/events', eventsRoutes);
app.use('/api/registrations', registrationsRoutes);
app.use('/api/teams', teamsRoutes);

// 404 for unknown API routes
app.use('/api/*', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

// Global error handler
// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  console.error('[EventX API Error]', err);
  const status = err.status || 500;
  res.status(status).json({
    error: err.isConfigError
      ? err.message
      : status >= 500
        ? 'Internal server error. Please try again.'
        : err.message,
  });
});

async function start() {
  await ensureInitialized();
  app.listen(config.port, () => {
    console.log(`EventX API running on http://localhost:${config.port} (database: ${db.mode})`);
  });
}

if (require.main === module) {
  start().catch((err) => {
    console.error('Failed to start EventX API:', err);
    process.exit(1);
  });
}

module.exports = { app, ensureInitialized };

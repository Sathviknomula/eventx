const path = require('path');
const crypto = require('crypto');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const supabaseUrl = (process.env.SUPABASE_URL || '').trim();
const supabaseServiceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
const useSupabase = Boolean(supabaseUrl && supabaseServiceKey);
const isVercel = Boolean(process.env.VERCEL);

// Generate a stable ephemeral secret if none is set in local dev,
// while reminding production deployments to configure JWT_SECRET.
if ((process.env.NODE_ENV === 'production' || isVercel) && !process.env.JWT_SECRET) {
  console.warn('[EventX] WARNING: JWT_SECRET is not set. Configure JWT_SECRET in your environment for production security.');
}
const jwtSecret = process.env.JWT_SECRET || crypto.createHash('sha256').update('eventx-local-dev-secret-change-in-production').digest('hex');

module.exports = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production' || isVercel,
  isVercel,
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  jwtSecret,
  jwtExpiresIn: '7d',
  cookieName: 'eventx_token',
  useSupabase,
  supabaseUrl,
  supabaseServiceKey,
  supabaseAnonKey: (process.env.SUPABASE_ANON_KEY || '').trim(),
  sqlitePath: isVercel
    ? path.join('/tmp', 'eventx.db')
    : path.resolve(__dirname, '../data/eventx.db'),
};

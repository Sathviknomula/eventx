const config = require('../config');
const { createSqliteAdapter } = require('./sqliteAdapter');
const { createSupabaseAdapter } = require('./supabaseAdapter');

const db = config.useSupabase ? createSupabaseAdapter() : createSqliteAdapter();

module.exports = db;

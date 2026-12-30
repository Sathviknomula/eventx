const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');
const config = require('../config');
const seedEvents = require('./seedData');
const { generateId } = require('../utils/crypto');

function sanitizeUser(row) {
  if (!row) return null;
  const { password_hash, ...rest } = row;
  return rest;
}

function createSqliteAdapter() {
  let db;

  function ensureDb() {
    if (db) return db;
    const dir = path.dirname(config.sqlitePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    db = new DatabaseSync(config.sqlitePath);
    db.exec('PRAGMA foreign_keys = ON;');
    db.exec('PRAGMA journal_mode = WAL;');
    return db;
  }

  function createSchema() {
    const conn = ensureDb();
    conn.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        full_name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE COLLATE NOCASE,
        password_hash TEXT NOT NULL,
        organization TEXT DEFAULT '',
        role TEXT NOT NULL DEFAULT 'participant' CHECK (role IN ('participant', 'admin')),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS events (
        id TEXT PRIMARY KEY,
        slug TEXT NOT NULL UNIQUE,
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        theme TEXT NOT NULL DEFAULT 'General',
        location TEXT NOT NULL,
        mode TEXT NOT NULL DEFAULT 'In-Person' CHECK (mode IN ('In-Person', 'Online', 'Hybrid')),
        event_date TEXT NOT NULL,
        end_date TEXT NOT NULL,
        registration_deadline TEXT NOT NULL,
        max_team_size INTEGER NOT NULL DEFAULT 4 CHECK (max_team_size >= 1 AND max_team_size <= 10),
        prize_pool TEXT DEFAULT '',
        status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed', 'completed')),
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS registrations (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        event_id TEXT NOT NULL,
        participant_name TEXT NOT NULL,
        participant_email TEXT NOT NULL,
        organization TEXT DEFAULT '',
        track TEXT DEFAULT 'General',
        experience_level TEXT NOT NULL DEFAULT 'Intermediate'
          CHECK (experience_level IN ('Beginner', 'Intermediate', 'Advanced')),
        notes TEXT DEFAULT '',
        status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled')),
        created_at TEXT NOT NULL,
        UNIQUE (user_id, event_id),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS teams (
        id TEXT PRIMARY KEY,
        event_id TEXT NOT NULL,
        name TEXT NOT NULL,
        description TEXT DEFAULT '',
        team_code TEXT NOT NULL UNIQUE COLLATE NOCASE,
        leader_id TEXT NOT NULL,
        max_members INTEGER NOT NULL DEFAULT 4 CHECK (max_members >= 1 AND max_members <= 10),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
        FOREIGN KEY (leader_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS team_members (
        id TEXT PRIMARY KEY,
        team_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('leader', 'member')),
        joined_at TEXT NOT NULL,
        UNIQUE (team_id, user_id),
        FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_registrations_user ON registrations(user_id);
      CREATE INDEX IF NOT EXISTS idx_registrations_event ON registrations(event_id);
      CREATE INDEX IF NOT EXISTS idx_teams_event ON teams(event_id);
      CREATE INDEX IF NOT EXISTS idx_teams_leader ON teams(leader_id);
      CREATE INDEX IF NOT EXISTS idx_team_members_team ON team_members(team_id);
      CREATE INDEX IF NOT EXISTS idx_team_members_user ON team_members(user_id);
    `);
  }

  function seed() {
    const conn = ensureDb();
    const now = new Date().toISOString();
    const insertEvent = conn.prepare(`
      INSERT OR IGNORE INTO events (
        id, slug, title, description, theme, location, mode,
        event_date, end_date, registration_deadline, max_team_size, prize_pool, status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const ev of seedEvents) {
      insertEvent.run(
        generateId(),
        ev.slug,
        ev.title,
        ev.description,
        ev.theme,
        ev.location,
        ev.mode,
        ev.event_date,
        ev.end_date,
        ev.registration_deadline,
        ev.max_team_size,
        ev.prize_pool,
        ev.status,
        now
      );
    }
  }

  function enrichTeam(teamRow) {
    if (!teamRow) return null;
    const conn = ensureDb();
    const event = conn
      .prepare('SELECT id, slug, title, theme, location, mode, event_date, end_date, registration_deadline, max_team_size, status FROM events WHERE id = ?')
      .get(teamRow.event_id);
    const leader = conn
      .prepare('SELECT id, full_name, email, organization FROM users WHERE id = ?')
      .get(teamRow.leader_id);
    const members = conn
      .prepare(`
        SELECT tm.id, tm.team_id, tm.user_id, tm.role, tm.joined_at,
               u.full_name, u.email, u.organization
        FROM team_members tm
        JOIN users u ON u.id = tm.user_id
        WHERE tm.team_id = ?
        ORDER BY CASE WHEN tm.role = 'leader' THEN 0 ELSE 1 END, tm.joined_at ASC
      `)
      .all(teamRow.id);

    return {
      ...teamRow,
      event: event || null,
      leader: leader || null,
      members,
      member_count: members.length,
    };
  }

  function isUniqueError(err) {
    const msg = String(err && err.message ? err.message : '');
    return msg.includes('UNIQUE constraint failed');
  }

  return {
    mode: 'sqlite',

    async init() {
      createSchema();
      seed();
    },

    users: {
      async findByEmail(email) {
        const conn = ensureDb();
        return conn.prepare('SELECT * FROM users WHERE lower(email) = lower(?)').get(email) || null;
      },

      async findById(id) {
        const conn = ensureDb();
        const row = conn.prepare('SELECT * FROM users WHERE id = ?').get(id);
        return sanitizeUser(row);
      },

      async create({ full_name, email, password_hash, organization = '' }) {
        const conn = ensureDb();
        const now = new Date().toISOString();
        const id = generateId();
        try {
          conn
            .prepare(`
              INSERT INTO users (id, full_name, email, password_hash, organization, role, created_at, updated_at)
              VALUES (?, ?, ?, ?, ?, 'participant', ?, ?)
            `)
            .run(id, full_name, email.toLowerCase(), password_hash, organization, now, now);
        } catch (err) {
          if (isUniqueError(err)) {
            const e = new Error('An account with this email already exists.');
            e.code = 'DUPLICATE_EMAIL';
            throw e;
          }
          throw err;
        }
        return this.findById(id);
      },

      async update(id, { full_name, organization }) {
        const conn = ensureDb();
        const now = new Date().toISOString();
        conn
          .prepare('UPDATE users SET full_name = ?, organization = ?, updated_at = ? WHERE id = ?')
          .run(full_name, organization, now, id);
        return this.findById(id);
      },
    },

    events: {
      async list({ search = '', theme = '', mode = '' } = {}) {
        const conn = ensureDb();
        const conditions = [];
        const params = [];

        if (search) {
          conditions.push('(lower(e.title) LIKE ? OR lower(e.description) LIKE ? OR lower(e.location) LIKE ? OR lower(e.theme) LIKE ?)');
          const pattern = `%${search.toLowerCase()}%`;
          params.push(pattern, pattern, pattern, pattern);
        }
        if (theme && theme !== 'all') {
          conditions.push('lower(e.theme) = lower(?)');
          params.push(theme);
        }
        if (mode && mode !== 'all') {
          conditions.push('lower(e.mode) = lower(?)');
          params.push(mode);
        }

        const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
        const rows = conn
          .prepare(`
            SELECT e.*,
              (SELECT COUNT(*) FROM registrations r WHERE r.event_id = e.id AND r.status = 'confirmed') AS registration_count,
              (SELECT COUNT(*) FROM teams t WHERE t.event_id = e.id) AS team_count
            FROM events e
            ${whereClause}
            ORDER BY e.event_date ASC
          `)
          .all(...params);
        return rows;
      },

      async findByIdOrSlug(idOrSlug) {
        const conn = ensureDb();
        const row = conn
          .prepare(`
            SELECT e.*,
              (SELECT COUNT(*) FROM registrations r WHERE r.event_id = e.id AND r.status = 'confirmed') AS registration_count,
              (SELECT COUNT(*) FROM teams t WHERE t.event_id = e.id) AS team_count
            FROM events e
            WHERE e.id = ? OR e.slug = ?
          `)
          .get(idOrSlug, idOrSlug);
        return row || null;
      },
    },

    registrations: {
      async findByUserAndEvent(userId, eventId) {
        const conn = ensureDb();
        return (
          conn
            .prepare('SELECT * FROM registrations WHERE user_id = ? AND event_id = ?')
            .get(userId, eventId) || null
        );
      },

      async findById(id) {
        const conn = ensureDb();
        return conn.prepare('SELECT * FROM registrations WHERE id = ?').get(id) || null;
      },

      async listByUser(userId) {
        const conn = ensureDb();
        const rows = conn
          .prepare(`
            SELECT r.*,
              e.slug AS event_slug,
              e.title AS event_title,
              e.theme AS event_theme,
              e.location AS event_location,
              e.mode AS event_mode,
              e.event_date AS event_date,
              e.end_date AS event_end_date,
              e.registration_deadline AS event_registration_deadline,
              e.max_team_size AS event_max_team_size,
              e.prize_pool AS event_prize_pool,
              e.status AS event_status,
              t.id AS team_id,
              t.name AS team_name,
              t.team_code AS team_code,
              tm.role AS team_role
            FROM registrations r
            JOIN events e ON e.id = r.event_id
            LEFT JOIN team_members tm ON tm.user_id = r.user_id
              AND tm.team_id IN (SELECT id FROM teams WHERE event_id = r.event_id)
            LEFT JOIN teams t ON t.id = tm.team_id
            WHERE r.user_id = ?
            ORDER BY r.created_at DESC
          `)
          .all(userId);
        return rows.map((row) => ({
          id: row.id,
          user_id: row.user_id,
          event_id: row.event_id,
          participant_name: row.participant_name,
          participant_email: row.participant_email,
          organization: row.organization,
          track: row.track,
          experience_level: row.experience_level,
          notes: row.notes,
          status: row.status,
          created_at: row.created_at,
          event: {
            id: row.event_id,
            slug: row.event_slug,
            title: row.event_title,
            theme: row.event_theme,
            location: row.event_location,
            mode: row.event_mode,
            event_date: row.event_date,
            end_date: row.event_end_date,
            registration_deadline: row.event_registration_deadline,
            max_team_size: row.event_max_team_size,
            prize_pool: row.event_prize_pool,
            status: row.event_status,
          },
          team: row.team_id
            ? {
                id: row.team_id,
                name: row.team_name,
                team_code: row.team_code,
                role: row.team_role,
              }
            : null,
        }));
      },

      async create(data) {
        const conn = ensureDb();
        const id = generateId();
        const now = new Date().toISOString();
        try {
          conn
            .prepare(`
              INSERT INTO registrations (
                id, user_id, event_id, participant_name, participant_email,
                organization, track, experience_level, notes, status, created_at
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'confirmed', ?)
            `)
            .run(
              id,
              data.user_id,
              data.event_id,
              data.participant_name,
              data.participant_email,
              data.organization || '',
              data.track || 'General',
              data.experience_level || 'Intermediate',
              data.notes || '',
              now
            );
        } catch (err) {
          if (isUniqueError(err)) {
            const e = new Error('You are already registered for this hackathon.');
            e.code = 'DUPLICATE_REGISTRATION';
            throw e;
          }
          throw err;
        }
        return this.findById(id);
      },

      async deleteByIdAndUser(id, userId) {
        const conn = ensureDb();
        const existing = conn
          .prepare('SELECT * FROM registrations WHERE id = ? AND user_id = ?')
          .get(id, userId);
        if (!existing) return null;
        conn.prepare('DELETE FROM registrations WHERE id = ? AND user_id = ?').run(id, userId);
        return existing;
      },
    },

    teams: {
      async findById(id) {
        const conn = ensureDb();
        const row = conn.prepare('SELECT * FROM teams WHERE id = ?').get(id);
        return enrichTeam(row);
      },

      async findByCode(teamCode) {
        const conn = ensureDb();
        const row = conn
          .prepare('SELECT * FROM teams WHERE upper(team_code) = upper(?)')
          .get(teamCode);
        return enrichTeam(row);
      },

      async findUserTeamForEvent(userId, eventId) {
        const conn = ensureDb();
        const row = conn
          .prepare(`
            SELECT t.*
            FROM teams t
            JOIN team_members tm ON tm.team_id = t.id
            WHERE tm.user_id = ? AND t.event_id = ?
            LIMIT 1
          `)
          .get(userId, eventId);
        return enrichTeam(row);
      },

      async listByUser(userId) {
        const conn = ensureDb();
        const rows = conn
          .prepare(`
            SELECT t.*, tm.role AS my_role
            FROM teams t
            JOIN team_members tm ON tm.team_id = t.id
            WHERE tm.user_id = ?
            ORDER BY t.created_at DESC
          `)
          .all(userId);
        return rows.map((row) => ({
          ...enrichTeam(row),
          my_role: row.my_role,
        }));
      },

      async create({ event_id, name, description = '', team_code, leader_id, max_members }) {
        const conn = ensureDb();
        const id = generateId();
        const memberId = generateId();
        const now = new Date().toISOString();

        conn.exec('BEGIN');
        try {
          conn
            .prepare(`
              INSERT INTO teams (id, event_id, name, description, team_code, leader_id, max_members, created_at, updated_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            `)
            .run(id, event_id, name, description, team_code.toUpperCase(), leader_id, max_members, now, now);

          conn
            .prepare(`
              INSERT INTO team_members (id, team_id, user_id, role, joined_at)
              VALUES (?, ?, ?, 'leader', ?)
            `)
            .run(memberId, id, leader_id, now);

          conn.exec('COMMIT');
        } catch (err) {
          conn.exec('ROLLBACK');
          if (isUniqueError(err)) {
            const e = new Error('Team code already exists. Please try again.');
            e.code = 'DUPLICATE_TEAM_CODE';
            throw e;
          }
          throw err;
        }
        return this.findById(id);
      },

      async addMember({ team_id, user_id, role = 'member' }) {
        const conn = ensureDb();
        const id = generateId();
        const now = new Date().toISOString();
        try {
          conn
            .prepare(`
              INSERT INTO team_members (id, team_id, user_id, role, joined_at)
              VALUES (?, ?, ?, ?, ?)
            `)
            .run(id, team_id, user_id, role, now);
        } catch (err) {
          if (isUniqueError(err)) {
            const e = new Error('You are already a member of this team.');
            e.code = 'ALREADY_MEMBER';
            throw e;
          }
          throw err;
        }
        return this.findById(team_id);
      },

      async removeMember({ team_id, user_id }) {
        const conn = ensureDb();
        conn
          .prepare('DELETE FROM team_members WHERE team_id = ? AND user_id = ?')
          .run(team_id, user_id);
        return this.findById(team_id);
      },

      async update(id, fields) {
        const conn = ensureDb();
        const updates = [];
        const params = [];

        if (fields.name !== undefined) {
          updates.push('name = ?');
          params.push(fields.name);
        }
        if (fields.description !== undefined) {
          updates.push('description = ?');
          params.push(fields.description);
        }
        if (fields.team_code !== undefined) {
          updates.push('team_code = ?');
          params.push(fields.team_code.toUpperCase());
        }
        updates.push('updated_at = ?');
        params.push(new Date().toISOString());
        params.push(id);

        try {
          conn.prepare(`UPDATE teams SET ${updates.join(', ')} WHERE id = ?`).run(...params);
        } catch (err) {
          if (isUniqueError(err)) {
            const e = new Error('Team code collision. Please try again.');
            e.code = 'DUPLICATE_TEAM_CODE';
            throw e;
          }
          throw err;
        }
        return this.findById(id);
      },

      async delete(id) {
        const conn = ensureDb();
        conn.prepare('DELETE FROM teams WHERE id = ?').run(id);
        return true;
      },
    },
  };
}

module.exports = { createSqliteAdapter };

const { createClient } = require('@supabase/supabase-js');
const config = require('../config');
const seedEvents = require('./seedData');

function sanitizeUser(row) {
  if (!row) return null;
  const { password_hash, ...rest } = row;
  return rest;
}

function createSupabaseAdapter() {
  const supabase = createClient(config.supabaseUrl, config.supabaseServiceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  async function enrichTeam(teamRow) {
    if (!teamRow) return null;

    const [{ data: event }, { data: leader }, { data: rawMembers }] = await Promise.all([
      supabase
        .from('events')
        .select('id, slug, title, theme, location, mode, event_date, end_date, registration_deadline, max_team_size, status')
        .eq('id', teamRow.event_id)
        .maybeSingle(),
      supabase
        .from('users')
        .select('id, full_name, email, organization')
        .eq('id', teamRow.leader_id)
        .maybeSingle(),
      supabase
        .from('team_members')
        .select('id, team_id, user_id, role, joined_at, users ( full_name, email, organization )')
        .eq('team_id', teamRow.id)
        .order('joined_at', { ascending: true }),
    ]);

    const members = (rawMembers || [])
      .map((m) => ({
        id: m.id,
        team_id: m.team_id,
        user_id: m.user_id,
        role: m.role,
        joined_at: m.joined_at,
        full_name: m.users ? m.users.full_name : '',
        email: m.users ? m.users.email : '',
        organization: m.users ? m.users.organization : '',
      }))
      .sort((a, b) => (a.role === 'leader' ? -1 : b.role === 'leader' ? 1 : 0));

    return {
      ...teamRow,
      event: event || null,
      leader: leader || null,
      members,
      member_count: members.length,
    };
  }

  return {
    mode: 'supabase',

    async init() {
      const { error, count, status } = await supabase
        .from('events')
        .select('id', { count: 'exact' })
        .limit(1);

      if (error || status >= 400) {
        const msg = error ? error.message : `HTTP ${status}`;
        const err = new Error(
          `Supabase connection failed for table "events" (${msg}). Ensure supabase/schema.sql has been executed in your Supabase SQL Editor and verify SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.`
        );
        err.status = 503;
        err.isConfigError = true;
        throw err;
      }

      const { error: usersError, status: usersStatus } = await supabase
        .from('users')
        .select('id')
        .limit(1);

      if (usersError || usersStatus >= 400) {
        const msg = usersError ? usersError.message : `HTTP ${usersStatus}`;
        const err = new Error(
          `Supabase table "users" check failed (${msg}). Run supabase/schema.sql in your Supabase SQL Editor.`
        );
        err.status = 503;
        err.isConfigError = true;
        throw err;
      }

      if (!count || count === 0) {
        const { error: seedError } = await supabase
          .from('events')
          .upsert(seedEvents, { onConflict: 'slug', ignoreDuplicates: true });
        if (seedError) {
          console.error('[EventX] Failed to seed sample events:', seedError.message);
        }
      }
    },

    users: {
      async findByEmail(email) {
        const normalized = String(email || '').trim().toLowerCase();
        const { data, error } = await supabase
          .from('users')
          .select('*')
          .eq('email', normalized)
          .maybeSingle();
        if (error) throw error;
        return data || null;
      },

      async findById(id) {
        const { data, error } = await supabase
          .from('users')
          .select('*')
          .eq('id', id)
          .maybeSingle();
        if (error) throw error;
        return sanitizeUser(data);
      },

      async create({ full_name, email, password_hash, organization = '' }) {
        const { data, error } = await supabase
          .from('users')
          .insert({
            full_name,
            email: email.toLowerCase(),
            password_hash,
            organization,
            role: 'participant',
          })
          .select('*')
          .single();

        if (error) {
          if (error.code === '23505') {
            const e = new Error('An account with this email already exists.');
            e.code = 'DUPLICATE_EMAIL';
            throw e;
          }
          throw error;
        }
        return sanitizeUser(data);
      },

      async update(id, { full_name, organization }) {
        const { data, error } = await supabase
          .from('users')
          .update({
            full_name,
            organization,
            updated_at: new Date().toISOString(),
          })
          .eq('id', id)
          .select('*')
          .single();
        if (error) throw error;
        return sanitizeUser(data);
      },
    },

    events: {
      async list({ search = '', theme = '', mode = '' } = {}) {
        let query = supabase.from('events').select('*').order('event_date', { ascending: true });
        if (theme && theme !== 'all') query = query.ilike('theme', theme);
        if (mode && mode !== 'all') query = query.ilike('mode', mode);

        const { data: events, error } = await query;
        if (error) throw error;

        let filtered = events || [];
        if (search) {
          const s = search.toLowerCase();
          filtered = filtered.filter(
            (ev) =>
              ev.title.toLowerCase().includes(s) ||
              ev.description.toLowerCase().includes(s) ||
              ev.location.toLowerCase().includes(s) ||
              ev.theme.toLowerCase().includes(s)
          );
        }

        const [{ data: regs }, { data: teams }] = await Promise.all([
          supabase.from('registrations').select('event_id, status').eq('status', 'confirmed'),
          supabase.from('teams').select('event_id'),
        ]);

        const regCounts = {};
        const teamCounts = {};
        (regs || []).forEach((r) => {
          regCounts[r.event_id] = (regCounts[r.event_id] || 0) + 1;
        });
        (teams || []).forEach((t) => {
          teamCounts[t.event_id] = (teamCounts[t.event_id] || 0) + 1;
        });

        return filtered.map((ev) => ({
          ...ev,
          registration_count: regCounts[ev.id] || 0,
          team_count: teamCounts[ev.id] || 0,
        }));
      },

      async findByIdOrSlug(idOrSlug) {
        const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idOrSlug);
        const { data: ev, error } = await supabase
          .from('events')
          .select('*')
          .eq(isUuid ? 'id' : 'slug', idOrSlug)
          .maybeSingle();
        if (error) throw error;
        if (!ev) return null;

        const [{ count: regCount }, { count: teamCount }] = await Promise.all([
          supabase
            .from('registrations')
            .select('*', { count: 'exact', head: true })
            .eq('event_id', ev.id)
            .eq('status', 'confirmed'),
          supabase.from('teams').select('*', { count: 'exact', head: true }).eq('event_id', ev.id),
        ]);

        return {
          ...ev,
          registration_count: regCount || 0,
          team_count: teamCount || 0,
        };
      },
    },

    registrations: {
      async findByUserAndEvent(userId, eventId) {
        const { data, error } = await supabase
          .from('registrations')
          .select('*')
          .eq('user_id', userId)
          .eq('event_id', eventId)
          .maybeSingle();
        if (error) throw error;
        return data || null;
      },

      async findById(id) {
        const { data, error } = await supabase
          .from('registrations')
          .select('*')
          .eq('id', id)
          .maybeSingle();
        if (error) throw error;
        return data || null;
      },

      async listByUser(userId) {
        const { data: regs, error } = await supabase
          .from('registrations')
          .select(`
            *,
            events (
              id, slug, title, theme, location, mode,
              event_date, end_date, registration_deadline, max_team_size, prize_pool, status
            )
          `)
          .eq('user_id', userId)
          .order('created_at', { ascending: false });
        if (error) throw error;

        const { data: memberships } = await supabase
          .from('team_members')
          .select('role, teams ( id, name, team_code, event_id )')
          .eq('user_id', userId);

        const teamByEvent = {};
        (memberships || []).forEach((m) => {
          if (m.teams) {
            teamByEvent[m.teams.event_id] = {
              id: m.teams.id,
              name: m.teams.name,
              team_code: m.teams.team_code,
              role: m.role,
            };
          }
        });

        return (regs || []).map((row) => ({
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
          event: row.events || null,
          team: teamByEvent[row.event_id] || null,
        }));
      },

      async create(data) {
        const { data: row, error } = await supabase
          .from('registrations')
          .insert({
            user_id: data.user_id,
            event_id: data.event_id,
            participant_name: data.participant_name,
            participant_email: data.participant_email,
            organization: data.organization || '',
            track: data.track || 'General',
            experience_level: data.experience_level || 'Intermediate',
            notes: data.notes || '',
            status: 'confirmed',
          })
          .select('*')
          .single();

        if (error) {
          if (error.code === '23505') {
            const e = new Error('You are already registered for this hackathon.');
            e.code = 'DUPLICATE_REGISTRATION';
            throw e;
          }
          throw error;
        }
        return row;
      },

      async deleteByIdAndUser(id, userId) {
        const { data, error } = await supabase
          .from('registrations')
          .delete()
          .eq('id', id)
          .eq('user_id', userId)
          .select('*')
          .maybeSingle();
        if (error) throw error;
        return data || null;
      },
    },

    teams: {
      async findById(id) {
        const { data, error } = await supabase.from('teams').select('*').eq('id', id).maybeSingle();
        if (error) throw error;
        return enrichTeam(data);
      },

      async findByCode(teamCode) {
        const normalized = String(teamCode || '').trim().toUpperCase();
        const { data, error } = await supabase
          .from('teams')
          .select('*')
          .eq('team_code', normalized)
          .maybeSingle();
        if (error) throw error;
        return enrichTeam(data);
      },

      async findUserTeamForEvent(userId, eventId) {
        const { data, error } = await supabase
          .from('team_members')
          .select('team_id, teams ( * )')
          .eq('user_id', userId);
        if (error) throw error;
        const match = (data || []).find((m) => m.teams && m.teams.event_id === eventId);
        return match ? enrichTeam(match.teams) : null;
      },

      async listByUser(userId) {
        const { data, error } = await supabase
          .from('team_members')
          .select('role, teams ( * )')
          .eq('user_id', userId);
        if (error) throw error;

        const results = [];
        for (const item of data || []) {
          if (!item.teams) continue;
          const enriched = await enrichTeam(item.teams);
          results.push({ ...enriched, my_role: item.role });
        }
        return results.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
      },

      async create({ event_id, name, description = '', team_code, leader_id, max_members }) {
        const { data: team, error } = await supabase
          .from('teams')
          .insert({
            event_id,
            name,
            description,
            team_code: team_code.toUpperCase(),
            leader_id,
            max_members,
          })
          .select('*')
          .single();

        if (error) {
          if (error.code === '23505') {
            const e = new Error('Team code already exists. Please try again.');
            e.code = 'DUPLICATE_TEAM_CODE';
            throw e;
          }
          throw error;
        }

        const { error: memberErr } = await supabase.from('team_members').insert({
          team_id: team.id,
          user_id: leader_id,
          role: 'leader',
        });

        if (memberErr) {
          await supabase.from('teams').delete().eq('id', team.id);
          throw memberErr;
        }

        return enrichTeam(team);
      },

      async addMember({ team_id, user_id, role = 'member' }) {
        const { error } = await supabase.from('team_members').insert({
          team_id,
          user_id,
          role,
        });
        if (error) {
          if (error.code === '23505') {
            const e = new Error('You are already a member of this team.');
            e.code = 'ALREADY_MEMBER';
            throw e;
          }
          throw error;
        }
        return this.findById(team_id);
      },

      async removeMember({ team_id, user_id }) {
        const { error } = await supabase
          .from('team_members')
          .delete()
          .eq('team_id', team_id)
          .eq('user_id', user_id);
        if (error) throw error;
        return this.findById(team_id);
      },

      async update(id, fields) {
        const payload = { updated_at: new Date().toISOString() };
        if (fields.name !== undefined) payload.name = fields.name;
        if (fields.description !== undefined) payload.description = fields.description;
        if (fields.team_code !== undefined) payload.team_code = fields.team_code.toUpperCase();

        const { data, error } = await supabase
          .from('teams')
          .update(payload)
          .eq('id', id)
          .select('*')
          .single();

        if (error) {
          if (error.code === '23505') {
            const e = new Error('Team code collision. Please try again.');
            e.code = 'DUPLICATE_TEAM_CODE';
            throw e;
          }
          throw error;
        }
        return enrichTeam(data);
      },

      async delete(id) {
        const { error } = await supabase.from('teams').delete().eq('id', id);
        if (error) throw error;
        return true;
      },
    },
  };
}

module.exports = { createSupabaseAdapter };

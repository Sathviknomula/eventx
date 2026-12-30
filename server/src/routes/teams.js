const express = require('express');
const db = require('../db');
const { requireAuth } = require('../middleware/auth');
const { generateTeamCode } = require('../utils/crypto');
const { cleanString, normalizeTeamCode } = require('../utils/validation');

const router = express.Router();

// All team endpoints require authentication
router.use(requireAuth);

async function generateUniqueCode() {
  for (let i = 0; i < 8; i += 1) {
    const code = generateTeamCode();
    const existing = await db.teams.findByCode(code);
    if (!existing) return code;
  }
  throw new Error('Could not generate a unique team code. Please try again.');
}

function isMemberOfTeam(team, userId) {
  return Boolean(team && (team.leader_id === userId || (team.members || []).some((m) => m.user_id === userId)));
}

// GET /api/teams/mine
router.get('/mine', async (req, res, next) => {
  try {
    const teams = await db.teams.listByUser(req.user.id);
    return res.json({ teams });
  } catch (err) {
    next(err);
  }
});

// GET /api/teams/:id
router.get('/:id', async (req, res, next) => {
  try {
    const team = await db.teams.findById(req.params.id);
    if (!team) {
      return res.status(404).json({ error: 'Team not found.' });
    }
    if (!isMemberOfTeam(team, req.user.id)) {
      return res.status(403).json({ error: 'You are not authorized to view this team.' });
    }
    return res.json({ team });
  } catch (err) {
    next(err);
  }
});

// POST /api/teams
router.post('/', async (req, res, next) => {
  try {
    const eventId = cleanString(req.body.event_id, 120);
    const name = cleanString(req.body.name, 80);
    const description = cleanString(req.body.description, 300);

    if (!eventId) {
      return res.status(400).json({ error: 'Please select a hackathon event for your team.' });
    }
    if (!name || name.length < 2) {
      return res.status(400).json({ error: 'Team name must be at least 2 characters.' });
    }

    const event = await db.events.findByIdOrSlug(eventId);
    if (!event) {
      return res.status(404).json({ error: 'Hackathon event not found.' });
    }

    const registration = await db.registrations.findByUserAndEvent(req.user.id, event.id);
    if (!registration) {
      return res.status(403).json({
        error: 'Please register for this hackathon before creating a team.',
      });
    }

    const existingTeam = await db.teams.findUserTeamForEvent(req.user.id, event.id);
    if (existingTeam) {
      return res.status(409).json({
        error: `You are already part of team "${existingTeam.name}" for this hackathon.`,
      });
    }

    const requestedMax = Number(req.body.max_members);
    const maxMembers =
      Number.isInteger(requestedMax) && requestedMax >= 2
        ? Math.min(requestedMax, event.max_team_size)
        : event.max_team_size;

    const teamCode = await generateUniqueCode();
    const team = await db.teams.create({
      event_id: event.id,
      name,
      description,
      team_code: teamCode,
      leader_id: req.user.id,
      max_members: maxMembers,
    });

    return res.status(201).json({
      team,
      message: `Team "${team.name}" created. Share code ${team.team_code} to invite teammates.`,
    });
  } catch (err) {
    if (err.code === 'DUPLICATE_TEAM_CODE') {
      return res.status(409).json({ error: err.message });
    }
    next(err);
  }
});

// POST /api/teams/join
router.post('/join', async (req, res, next) => {
  try {
    const teamCode = normalizeTeamCode(req.body.team_code);
    if (!teamCode || teamCode.length < 4) {
      return res.status(400).json({ error: 'Please enter a valid team invite code.' });
    }

    const team = await db.teams.findByCode(teamCode);
    if (!team) {
      return res.status(404).json({ error: 'No team found with that invite code.' });
    }

    if (isMemberOfTeam(team, req.user.id)) {
      return res.status(409).json({ error: `You are already a member of "${team.name}".` });
    }

    const registration = await db.registrations.findByUserAndEvent(req.user.id, team.event_id);
    if (!registration) {
      return res.status(403).json({
        error: `Please register for "${team.event ? team.event.title : 'this hackathon'}" before joining this team.`,
        event_id: team.event_id,
        event_slug: team.event ? team.event.slug : null,
      });
    }

    const existingTeamForEvent = await db.teams.findUserTeamForEvent(req.user.id, team.event_id);
    if (existingTeamForEvent) {
      return res.status(409).json({
        error: `You are already in team "${existingTeamForEvent.name}" for this hackathon.`,
      });
    }

    if (team.member_count >= team.max_members) {
      return res.status(409).json({ error: `Team "${team.name}" is already full (${team.max_members}/${team.max_members}).` });
    }

    const updated = await db.teams.addMember({
      team_id: team.id,
      user_id: req.user.id,
      role: 'member',
    });

    return res.json({
      team: updated,
      message: `You joined team "${updated.name}".`,
    });
  } catch (err) {
    if (err.code === 'ALREADY_MEMBER') {
      return res.status(409).json({ error: err.message });
    }
    next(err);
  }
});

// PATCH /api/teams/:id (leader only)
router.patch('/:id', async (req, res, next) => {
  try {
    const team = await db.teams.findById(req.params.id);
    if (!team) {
      return res.status(404).json({ error: 'Team not found.' });
    }
    if (team.leader_id !== req.user.id) {
      return res.status(403).json({ error: 'Only the team leader can modify team details.' });
    }

    const fields = {};
    if (req.body.name !== undefined) {
      const name = cleanString(req.body.name, 80);
      if (!name || name.length < 2) {
        return res.status(400).json({ error: 'Team name must be at least 2 characters.' });
      }
      fields.name = name;
    }
    if (req.body.description !== undefined) {
      fields.description = cleanString(req.body.description, 300);
    }

    if (Object.keys(fields).length === 0) {
      return res.status(400).json({ error: 'No valid fields provided to update.' });
    }

    const updated = await db.teams.update(team.id, fields);
    return res.json({ team: updated, message: 'Team details updated.' });
  } catch (err) {
    next(err);
  }
});

// POST /api/teams/:id/regenerate-code (leader only)
router.post('/:id/regenerate-code', async (req, res, next) => {
  try {
    const team = await db.teams.findById(req.params.id);
    if (!team) {
      return res.status(404).json({ error: 'Team not found.' });
    }
    if (team.leader_id !== req.user.id) {
      return res.status(403).json({ error: 'Only the team leader can regenerate the invite code.' });
    }

    const newCode = await generateUniqueCode();
    const updated = await db.teams.update(team.id, { team_code: newCode });
    return res.json({ team: updated, message: `New invite code generated: ${updated.team_code}` });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/teams/:id/members/:userId (leader removes member, or member leaves self)
router.delete('/:id/members/:userId', async (req, res, next) => {
  try {
    const team = await db.teams.findById(req.params.id);
    if (!team) {
      return res.status(404).json({ error: 'Team not found.' });
    }

    const targetUserId = req.params.userId;
    const isLeader = team.leader_id === req.user.id;
    const isSelf = targetUserId === req.user.id;

    if (!isLeader && !isSelf) {
      return res.status(403).json({ error: 'Only the team leader can remove other members.' });
    }

    if (targetUserId === team.leader_id) {
      return res.status(400).json({
        error: 'The team leader cannot leave without deleting the team.',
      });
    }

    const targetMember = (team.members || []).find((m) => m.user_id === targetUserId);
    if (!targetMember) {
      return res.status(404).json({ error: 'Member not found in this team.' });
    }

    const updated = await db.teams.removeMember({ team_id: team.id, user_id: targetUserId });
    return res.json({
      team: updated,
      message: isSelf ? 'You left the team.' : 'Member removed from the team.',
    });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/teams/:id (leader only)
router.delete('/:id', async (req, res, next) => {
  try {
    const team = await db.teams.findById(req.params.id);
    if (!team) {
      return res.status(404).json({ error: 'Team not found.' });
    }
    if (team.leader_id !== req.user.id) {
      return res.status(403).json({ error: 'Only the team leader can delete this team.' });
    }

    await db.teams.delete(team.id);
    return res.json({ message: 'Team deleted successfully.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

const express = require('express');
const db = require('../db');
const { requireAuth } = require('../middleware/auth');
const { cleanString, isValidEmail, normalizeEmail } = require('../utils/validation');

const router = express.Router();

const ALLOWED_EXPERIENCE = new Set(['Beginner', 'Intermediate', 'Advanced']);

// All registration endpoints require authentication
router.use(requireAuth);

// GET /api/registrations/mine
router.get('/mine', async (req, res, next) => {
  try {
    const registrations = await db.registrations.listByUser(req.user.id);
    return res.json({ registrations });
  } catch (err) {
    next(err);
  }
});

// POST /api/registrations
router.post('/', async (req, res, next) => {
  try {
    const eventId = cleanString(req.body.event_id, 120);
    if (!eventId) {
      return res.status(400).json({ error: 'Event ID is required.' });
    }

    const event = await db.events.findByIdOrSlug(eventId);
    if (!event) {
      return res.status(404).json({ error: 'Hackathon event not found.' });
    }

    if (event.status !== 'open') {
      return res.status(400).json({ error: 'Registrations for this hackathon are closed.' });
    }

    const deadlineMs = new Date(event.registration_deadline).getTime();
    if (!Number.isNaN(deadlineMs) && deadlineMs < Date.now()) {
      return res.status(400).json({ error: 'The registration deadline for this hackathon has passed.' });
    }

    const existing = await db.registrations.findByUserAndEvent(req.user.id, event.id);
    if (existing) {
      return res.status(409).json({ error: 'You are already registered for this hackathon.' });
    }

    const participantName = cleanString(req.body.participant_name || req.user.full_name, 120);
    const participantEmail = normalizeEmail(req.body.participant_email || req.user.email);
    const organization = cleanString(
      req.body.organization !== undefined ? req.body.organization : req.user.organization,
      120
    );
    const track = cleanString(req.body.track || event.theme || 'General', 80);
    const experienceInput = cleanString(req.body.experience_level || 'Intermediate', 30);
    const experienceLevel = ALLOWED_EXPERIENCE.has(experienceInput) ? experienceInput : 'Intermediate';
    const notes = cleanString(req.body.notes, 500);

    if (!participantName || participantName.length < 2) {
      return res.status(400).json({ error: 'Participant name is required.' });
    }
    if (!isValidEmail(participantEmail)) {
      return res.status(400).json({ error: 'A valid participant email is required.' });
    }

    const registration = await db.registrations.create({
      user_id: req.user.id,
      event_id: event.id,
      participant_name: participantName,
      participant_email: participantEmail,
      organization,
      track,
      experience_level: experienceLevel,
      notes,
    });

    return res.status(201).json({
      registration,
      message: `Successfully registered for ${event.title}.`,
    });
  } catch (err) {
    if (err.code === 'DUPLICATE_REGISTRATION') {
      return res.status(409).json({ error: err.message });
    }
    next(err);
  }
});

// DELETE /api/registrations/:id
router.delete('/:id', async (req, res, next) => {
  try {
    const existing = await db.registrations.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Registration not found.' });
    }
    if (existing.user_id !== req.user.id) {
      return res.status(403).json({ error: 'You are not authorized to cancel this registration.' });
    }

    const team = await db.teams.findUserTeamForEvent(req.user.id, existing.event_id);
    if (team) {
      if (team.leader_id === req.user.id && team.member_count > 1) {
        return res.status(409).json({
          error:
            'You are the leader of a team with other members for this event. Remove members or delete the team before cancelling your registration.',
        });
      }
      if (team.leader_id === req.user.id) {
        await db.teams.delete(team.id);
      } else {
        await db.teams.removeMember({ team_id: team.id, user_id: req.user.id });
      }
    }

    await db.registrations.deleteByIdAndUser(req.params.id, req.user.id);
    return res.json({ message: 'Registration cancelled.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

const express = require('express');
const db = require('../db');
const { optionalAuth } = require('../middleware/auth');
const { cleanString } = require('../utils/validation');

const router = express.Router();

// GET /api/events
router.get('/', optionalAuth, async (req, res, next) => {
  try {
    const search = cleanString(req.query.search, 120);
    const theme = cleanString(req.query.theme, 60);
    const mode = cleanString(req.query.mode, 40);

    const events = await db.events.list({ search, theme, mode });

    let registeredEventIds = new Set();
    if (req.user) {
      const userRegs = await db.registrations.listByUser(req.user.id);
      registeredEventIds = new Set(userRegs.map((r) => r.event_id));
    }

    const enriched = events.map((ev) => ({
      ...ev,
      is_registered: registeredEventIds.has(ev.id),
    }));

    return res.json({ events: enriched });
  } catch (err) {
    next(err);
  }
});

// GET /api/events/:idOrSlug
router.get('/:idOrSlug', optionalAuth, async (req, res, next) => {
  try {
    const event = await db.events.findByIdOrSlug(req.params.idOrSlug);
    if (!event) {
      return res.status(404).json({ error: 'Hackathon event not found.' });
    }

    let registration = null;
    let team = null;
    if (req.user) {
      registration = await db.registrations.findByUserAndEvent(req.user.id, event.id);
      team = await db.teams.findUserTeamForEvent(req.user.id, event.id);
    }

    return res.json({
      event: {
        ...event,
        is_registered: Boolean(registration),
      },
      registration,
      team,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

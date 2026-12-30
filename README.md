# EventX — Hackathon Registration & Team Management

A clean, responsive white-theme web application for discovering hackathons, registering participants without duplicates, and creating/managing teams using shareable invite codes.

## Features

- **Home Page**: EventX introduction, feature highlights, and available hackathons with sample seed events.
- **Authentication**: Account signup, login, profile editing, and secure logout (HTTP-only cookie + Bearer JWT). Passwords are hashed using Node's built-in `crypto.scryptSync` with random per-user salts.
- **Hackathon Listing & Details**: Browse, search, and filter hackathons by theme and format (Online, In-Person, Hybrid), with full details, dates, location, prize pool, and registration deadline.
- **Event Registration**: Authenticated registration form with backend + database `UNIQUE(user_id, event_id)` enforcement to prevent duplicate registrations.
- **Team Management**: Create teams for registered hackathons, auto-generate unique invite codes (`EVX-XXXXXX`), join teams by code, copy invite codes, and edit/delete teams or remove members.
- **Authorization**: Protected participant dashboard; only the team leader can modify team details, regenerate invite codes, remove members, or delete the team.
- **Database Support**:
  - Full **Supabase / PostgreSQL** schema (`supabase/schema.sql`) with `users`, `events`, `registrations`, `teams`, `team_members`, indexes, foreign keys, unique constraints, RLS policies, and seed hackathons.
  - Zero-config **local SQLite fallback** (`node:sqlite` in Node 22+) implementing the exact same schema so the project runs immediately without setup errors.

## Tech Stack

- **Frontend**: React 18, Vite, Tailwind CSS, React Router, Lucide Icons
- **Backend**: Node.js, Express, JWT Auth, `node:crypto` scrypt password hashing
- **Database**: Supabase (PostgreSQL) via `@supabase/supabase-js` or built-in SQLite fallback
- **Deployment**: Ready for Vercel (`vercel.json` + `api/index.js`)

## Quick Start (Local)

```bash
# 1. Install all dependencies
npm run install:all

# 2. Run backend (port 5000) and frontend (port 5173) together
npm run dev
```

Open `http://localhost:5173`. The API runs on `http://localhost:5000` (`GET /api/health`).

## Connect Supabase (Optional, Recommended for Production)

1. Create a project at [supabase.com](https://supabase.com).
2. Open the **SQL Editor** and run `supabase/schema.sql`.
3. Copy `server/.env.example` to `server/.env` and set:
   ```env
   SUPABASE_URL=https://your-project.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
   JWT_SECRET=your-long-random-secret
   ```
4. Restart the server. `GET /api/health` will report `"database": "supabase"`.

## API Endpoints

- `GET /api/health` — Service & active database mode
- `POST /api/auth/signup` — Create participant account
- `POST /api/auth/login` — Log in and issue JWT cookie + token
- `POST /api/auth/logout` — Clear auth session
- `GET /api/auth/me` — Get current user (protected)
- `PATCH /api/auth/me` — Update profile (protected)
- `GET /api/events` — List hackathons (`?search=&theme=&mode=`)
- `GET /api/events/:idOrSlug` — Event details + caller's registration/team
- `GET /api/registrations/mine` — Current user's registrations (protected)
- `POST /api/registrations` — Register for an event; returns `409` on duplicates (protected)
- `DELETE /api/registrations/:id` — Cancel own registration (protected)
- `GET /api/teams/mine` — Current user's teams with member rosters (protected)
- `GET /api/teams/:id` — View team (members only)
- `POST /api/teams` — Create team and generate invite code (protected)
- `POST /api/teams/join` — Join team with invite code (protected)
- `PATCH /api/teams/:id` — Update team name/description (leader only)
- `POST /api/teams/:id/regenerate-code` — Regenerate invite code (leader only)
- `DELETE /api/teams/:id/members/:userId` — Remove member (leader) or leave team (self)
- `DELETE /api/teams/:id` — Delete team (leader only)

## Deploying to Vercel

This repo includes `vercel.json` and `api/index.js` so the React frontend and Express API deploy together as a single Vercel project:

1. Push the repository to GitHub.
2. Import the repository in Vercel.
3. Add environment variables in Vercel Project Settings:
   - `JWT_SECRET`
   - `SUPABASE_URL` (recommended for persistent production storage)
   - `SUPABASE_SERVICE_ROLE_KEY` (recommended for persistent production storage)
4. Deploy!

# GNAR Tracker

A web app for tracking [GNAR](https://www.powder.com/stories/gnar-game/) scores — Gaffney's Numerical Assessment of Radness — a ski/snowboard points game played on the mountain.

**Live app:** https://gnar.olson.cool

## Stack

- **Frontend:** React 19, Vite, Material UI
- **Backend:** Node.js, Express
- **Database:** SQLite via `better-sqlite3`

## Features

- Create and manage GNAR games with custom player rosters
- Log scored activities (lines, ECPs, social points) per player per day
- Real-time leaderboard
- Admin panel for managing activities, players, and games
- Super admin role for cross-game management

## Getting Started

```bash
npm install
cp .env.example .env   # fill in your credentials
npm run dev            # runs Express + Vite concurrently
```

For production:

```bash
npm start              # builds frontend then starts server
```

## Database

The SQLite database (`gnar.db`) is excluded from this repo. The schema is created automatically on first run via `better-sqlite3` — see the database setup block in `server.js`.

require('dotenv').config();
const express = require('express');
const Database = require('better-sqlite3');
const crypto = require('crypto');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3002;

const SUPER_ADMIN_USERNAME = process.env.SUPER_ADMIN_USERNAME;
const SUPER_ADMIN_PASSWORD = process.env.SUPER_ADMIN_PASSWORD;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'dist')));

// --- Database Setup ---
const db = new Database(path.join(__dirname, 'gnar.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// --- Default Activities List (for seeding new games) ---
const DEFAULT_ACTIVITIES = [
  { name: 'Green Run', category: 'line', points: 100, description: 'Complete a green (easy) run' },
  { name: 'Blue Run', category: 'line', points: 250, description: 'Complete a blue (intermediate) run' },
  { name: 'Black Diamond', category: 'line', points: 500, description: 'Complete a black diamond run' },
  { name: 'Double Black Diamond', category: 'line', points: 1000, description: 'Complete a double black diamond run' },
  { name: 'Cliff Drop (Small)', category: 'line', points: 750, description: 'Send a small cliff drop' },
  { name: 'Cliff Drop (Large)', category: 'line', points: 1500, description: 'Send a large cliff drop' },
  { name: 'Backcountry Line', category: 'line', points: 2000, description: 'Complete a backcountry line' },
  { name: 'First Chair', category: 'ecp_daily', points: 3000, description: 'Be the first person on the chairlift' },
  { name: 'Ski/Ride in Costume', category: 'ecp_daily', points: 500, description: 'Ski or ride while wearing a full costume' },
  { name: 'Ski/Ride Naked', category: 'ecp_daily', points: 5000, description: 'Ski or ride completely naked (good luck)' },
  { name: 'Ego Claim', category: 'ecp_unlimited', points: 500, description: 'Yell "I\'m the best skier on the mountain!" to strangers' },
  { name: 'Pro Call Out', category: 'ecp_unlimited', points: 500, description: 'Yell to any pro "I can\'t believe you\'re a pro!"' },
  { name: 'Fart Claim', category: 'ecp_unlimited', points: 500, description: 'Fart in a crowded gondola and loudly claim it' },
  { name: 'Sing Full Song on Chairlift', category: 'ecp_unlimited', points: 10000, description: 'Sing an entire song at full volume on a packed chairlift' },
  { name: 'High Five a Stranger', category: 'ecp_unlimited', points: 100, description: 'High five a random stranger on the mountain' },
  { name: 'Dance in Lift Line', category: 'ecp_unlimited', points: 250, description: 'Bust out dance moves while waiting in the lift line' },
  { name: 'Yard Sale Recovery', category: 'ecp_unlimited', points: 300, description: 'Lose gear in a crash, recover it all, keep going' },
  { name: 'Air Guitar on Run', category: 'ecp_unlimited', points: 200, description: 'Shred air guitar while skiing/riding down' },
  { name: 'Pizza Slice While Skiing', category: 'ecp_unlimited', points: 750, description: 'Eat a slice of pizza while actively skiing' },
  { name: 'Freestyle Trick', category: 'ecp_unlimited', points: 500, description: 'Land any freestyle trick (spin, flip, grab, etc.)' },
  { name: 'Spread Eagle', category: 'ecp_unlimited', points: 300, description: 'Full spread eagle off a jump or roller' },
  { name: 'Pass Pulled', category: 'penalty', points: -5000, description: 'Get your ski pass pulled by patrol' },
  { name: 'Day Ender', category: 'penalty', points: -3000, description: 'Injury or fall that ends your day' },
  { name: 'Cutting Lift Line', category: 'penalty', points: -2500, description: 'Cut the lift line (shame!)' },
  { name: 'Lose Two Skis', category: 'penalty', points: -2000, description: 'Eject both skis in a crash' },
  { name: 'Lose One Ski', category: 'penalty', points: -1000, description: 'Eject one ski in a crash' },
  { name: 'Tomahawk', category: 'penalty', points: -2000, description: 'Roll 2+ times after a crash' },
  { name: 'Lose Snowboard', category: 'penalty', points: -3000, description: 'Lose your snowboard in a crash' },
  { name: 'Complaining About Conditions', category: 'penalty', points: -500, description: 'Complain about snow/weather conditions' },
];

// --- Schema Migration & Creation ---
function initDatabase() {
  const hasOldSchema = !!db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='players'").get();
  const hasNewSchema = !!db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='games'").get();

  if (hasOldSchema && !hasNewSchema) {
    console.log('Running schema migration to multi-game architecture...');
    db.transaction(() => {
      // Rename conflicting tables
      db.exec(`
        ALTER TABLE activities RENAME TO _v1_activities;
        ALTER TABLE score_claims RENAME TO _v1_score_claims;
        ALTER TABLE sessions RENAME TO _v1_sessions;
      `);

      // Create new schema
      db.exec(`
        CREATE TABLE users (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL UNIQUE,
          password TEXT NOT NULL,
          created_at TEXT DEFAULT (datetime('now'))
        );

        CREATE TABLE games (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          title TEXT NOT NULL,
          join_code TEXT NOT NULL UNIQUE,
          status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','ended')),
          winner_id INTEGER REFERENCES users(id),
          created_by INTEGER REFERENCES users(id),
          created_at TEXT DEFAULT (datetime('now')),
          ended_at TEXT
        );

        CREATE TABLE game_players (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          game_id INTEGER NOT NULL REFERENCES games(id),
          user_id INTEGER NOT NULL REFERENCES users(id),
          is_admin INTEGER NOT NULL DEFAULT 0,
          joined_at TEXT DEFAULT (datetime('now')),
          UNIQUE(game_id, user_id)
        );

        CREATE TABLE activities (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          game_id INTEGER NOT NULL REFERENCES games(id),
          name TEXT NOT NULL,
          category TEXT NOT NULL CHECK(category IN ('line','ecp_daily','ecp_unlimited','penalty')),
          points INTEGER NOT NULL,
          description TEXT
        );

        CREATE TABLE score_claims (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          game_id INTEGER NOT NULL REFERENCES games(id),
          user_id INTEGER NOT NULL REFERENCES users(id),
          activity_id INTEGER NOT NULL REFERENCES activities(id),
          status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','confirmed','denied')),
          notes TEXT,
          claimed_at TEXT DEFAULT (datetime('now')),
          confirmed_at TEXT,
          confirmed_by INTEGER REFERENCES users(id)
        );

        CREATE TABLE sessions (
          token TEXT PRIMARY KEY,
          user_id INTEGER REFERENCES users(id),
          is_super_admin INTEGER NOT NULL DEFAULT 0,
          created_at TEXT DEFAULT (datetime('now'))
        );
      `);

      // Migrate players -> users (preserve IDs)
      db.exec(`INSERT INTO users (id, name, password, created_at) SELECT id, name, password, created_at FROM players;`);

      // Create the OG GNAR game
      const ogGame = db.prepare(`
        INSERT INTO games (id, title, join_code, status, created_at, ended_at)
        VALUES (1, 'OG GNAR - Winter Park - 3/15/26', 'OGGNAR', 'ended', datetime('now'), datetime('now'))
      `).run();

      // Migrate players -> game_players for OG GNAR
      db.exec(`
        INSERT INTO game_players (game_id, user_id, is_admin, joined_at)
        SELECT 1, id, is_admin, created_at FROM players;
      `);

      // Migrate activities -> game-scoped activities
      db.exec(`
        INSERT INTO activities (id, game_id, name, category, points, description)
        SELECT id, 1, name, category, points, description FROM _v1_activities;
      `);

      // Migrate score_claims (player_id -> user_id, add game_id=1)
      db.exec(`
        INSERT INTO score_claims (id, game_id, user_id, activity_id, status, notes, claimed_at, confirmed_at, confirmed_by)
        SELECT id, 1, player_id, activity_id, status, notes, claimed_at, confirmed_at, confirmed_by FROM _v1_score_claims;
      `);

      // Migrate sessions (player_id -> user_id, is_admin -> is_super_admin only for null player_id)
      db.exec(`
        INSERT INTO sessions (token, user_id, is_super_admin, created_at)
        SELECT token, player_id,
          CASE WHEN player_id IS NULL AND is_admin = 1 THEN 1 ELSE 0 END,
          created_at
        FROM _v1_sessions;
      `);

      // Update autoincrement sequences
      db.exec(`
        UPDATE sqlite_sequence SET seq = (SELECT MAX(id) FROM users) WHERE name = 'users';
        UPDATE sqlite_sequence SET seq = (SELECT MAX(id) FROM activities) WHERE name = 'activities';
        UPDATE sqlite_sequence SET seq = (SELECT MAX(id) FROM score_claims) WHERE name = 'score_claims';
      `);

      console.log('Migration complete. OG GNAR game created with existing data.');
    })();
  } else if (!hasNewSchema) {
    // Fresh install - create new schema
    db.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE,
        password TEXT NOT NULL,
        created_at TEXT DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS games (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        join_code TEXT NOT NULL UNIQUE,
        status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','ended')),
        winner_id INTEGER REFERENCES users(id),
        created_by INTEGER REFERENCES users(id),
        created_at TEXT DEFAULT (datetime('now')),
        ended_at TEXT
      );

      CREATE TABLE IF NOT EXISTS game_players (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        game_id INTEGER NOT NULL REFERENCES games(id),
        user_id INTEGER NOT NULL REFERENCES users(id),
        is_admin INTEGER NOT NULL DEFAULT 0,
        joined_at TEXT DEFAULT (datetime('now')),
        UNIQUE(game_id, user_id)
      );

      CREATE TABLE IF NOT EXISTS activities (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        game_id INTEGER NOT NULL REFERENCES games(id),
        name TEXT NOT NULL,
        category TEXT NOT NULL CHECK(category IN ('line','ecp_daily','ecp_unlimited','penalty')),
        points INTEGER NOT NULL,
        description TEXT
      );

      CREATE TABLE IF NOT EXISTS score_claims (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        game_id INTEGER NOT NULL REFERENCES games(id),
        user_id INTEGER NOT NULL REFERENCES users(id),
        activity_id INTEGER NOT NULL REFERENCES activities(id),
        status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','confirmed','denied')),
        notes TEXT,
        claimed_at TEXT DEFAULT (datetime('now')),
        confirmed_at TEXT,
        confirmed_by INTEGER REFERENCES users(id)
      );

      CREATE TABLE IF NOT EXISTS sessions (
        token TEXT PRIMARY KEY,
        user_id INTEGER REFERENCES users(id),
        is_super_admin INTEGER NOT NULL DEFAULT 0,
        created_at TEXT DEFAULT (datetime('now'))
      );
    `);
  }
}

initDatabase();

// --- Helpers ---
function hashPassword(password) {
  return crypto.createHash('sha256').update(password).digest('hex');
}

function generateJoinCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code;
  do {
    code = Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  } while (db.prepare('SELECT id FROM games WHERE join_code = ?').get(code));
  return code;
}

function createSession(userId, isSuperAdmin) {
  const token = crypto.randomBytes(32).toString('hex');
  db.prepare('INSERT INTO sessions (token, user_id, is_super_admin) VALUES (?, ?, ?)').run(token, userId, isSuperAdmin ? 1 : 0);
  return token;
}

function seedGameActivities(gameId) {
  const insert = db.prepare('INSERT INTO activities (game_id, name, category, points, description) VALUES (?, ?, ?, ?, ?)');
  for (const a of DEFAULT_ACTIVITIES) {
    insert.run(gameId, a.name, a.category, a.points, a.description);
  }
}

// --- Auth Middleware ---
function auth(req, res, next) {
  const token = req.headers.authorization?.replace('Bearer ', '');
  if (!token) return res.status(401).json({ error: 'Not authenticated' });

  const session = db.prepare('SELECT * FROM sessions WHERE token = ?').get(token);
  if (!session) return res.status(401).json({ error: 'Invalid session' });

  if (session.is_super_admin && !session.user_id) {
    req.user = { id: null, name: SUPER_ADMIN_USERNAME, isSuperAdmin: true };
  } else {
    const user = db.prepare('SELECT id, name FROM users WHERE id = ?').get(session.user_id);
    if (!user) return res.status(401).json({ error: 'User not found' });
    req.user = { id: user.id, name: user.name, isSuperAdmin: false };
  }
  next();
}

function requireAuth(req, res, next) {
  return auth(req, res, next);
}

function requireSuperAdmin(req, res, next) {
  auth(req, res, () => {
    if (!req.user.isSuperAdmin) return res.status(403).json({ error: 'Super admin access required' });
    next();
  });
}

// Returns game_players row or null
function getGamePlayer(gameId, userId) {
  return db.prepare('SELECT * FROM game_players WHERE game_id = ? AND user_id = ?').get(gameId, userId);
}

// Middleware: ensures req.user is a member of the game (or super admin)
function requireGameMember(req, res, next) {
  auth(req, res, () => {
    if (req.user.isSuperAdmin) return next();
    const gameId = parseInt(req.params.gameId || req.params.id);
    const gp = getGamePlayer(gameId, req.user.id);
    if (!gp) return res.status(403).json({ error: 'Not a member of this game' });
    req.gamePlayer = gp;
    next();
  });
}

// Middleware: ensures req.user is a game admin (or super admin)
function requireGameAdmin(req, res, next) {
  auth(req, res, () => {
    if (req.user.isSuperAdmin) return next();
    const gameId = parseInt(req.params.gameId || req.params.id);
    const gp = getGamePlayer(gameId, req.user.id);
    if (!gp || !gp.is_admin) return res.status(403).json({ error: 'Game admin access required' });
    req.gamePlayer = gp;
    next();
  });
}

// ===== AUTH ROUTES =====

app.post('/api/auth/register', (req, res) => {
  const { name, password } = req.body;
  if (!name?.trim() || !password) return res.status(400).json({ error: 'Name and password are required' });
  if (password.length < 4) return res.status(400).json({ error: 'Password must be at least 4 characters' });
  if (name.trim().toLowerCase() === SUPER_ADMIN_USERNAME) return res.status(400).json({ error: 'That name is reserved' });

  try {
    const result = db.prepare('INSERT INTO users (name, password) VALUES (?, ?)').run(name.trim(), hashPassword(password));
    const user = db.prepare('SELECT id, name FROM users WHERE id = ?').get(result.lastInsertRowid);
    const token = createSession(user.id, false);
    res.status(201).json({ token, user: { id: user.id, name: user.name, isSuperAdmin: false } });
  } catch (err) {
    if (err.code === 'SQLITE_CONSTRAINT_UNIQUE') return res.status(409).json({ error: 'Player name already taken' });
    throw err;
  }
});

app.post('/api/auth/login', (req, res) => {
  const { name, password } = req.body;
  if (!name || !password) return res.status(400).json({ error: 'Name and password are required' });

  if (name.toLowerCase() === SUPER_ADMIN_USERNAME && password === SUPER_ADMIN_PASSWORD) {
    const token = createSession(null, true);
    return res.json({ token, user: { id: null, name: SUPER_ADMIN_USERNAME, isSuperAdmin: true } });
  }

  const user = db.prepare('SELECT * FROM users WHERE name = ?').get(name.trim());
  if (!user || user.password !== hashPassword(password)) {
    return res.status(401).json({ error: 'Invalid name or password' });
  }

  const token = createSession(user.id, false);
  res.json({ token, user: { id: user.id, name: user.name, isSuperAdmin: false } });
});

app.post('/api/auth/logout', auth, (req, res) => {
  const token = req.headers.authorization?.replace('Bearer ', '');
  db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
  res.json({ success: true });
});

app.get('/api/auth/me', auth, (req, res) => {
  res.json(req.user);
});

app.patch('/api/auth/profile', auth, (req, res) => {
  if (req.user.isSuperAdmin) return res.status(403).json({ error: 'Super admin profile cannot be changed here' });

  const { current_password, new_name, new_password } = req.body;
  if (!current_password) return res.status(400).json({ error: 'Current password is required' });
  if (!new_name && !new_password) return res.status(400).json({ error: 'Provide a new name or new password' });

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (!user || user.password !== hashPassword(current_password)) {
    return res.status(401).json({ error: 'Current password is incorrect' });
  }

  if (new_name) {
    if (new_name.trim().toLowerCase() === SUPER_ADMIN_USERNAME) return res.status(400).json({ error: 'That name is reserved' });
    try {
      db.prepare('UPDATE users SET name = ? WHERE id = ?').run(new_name.trim(), req.user.id);
    } catch (err) {
      if (err.code === 'SQLITE_CONSTRAINT_UNIQUE') return res.status(409).json({ error: 'Name already taken' });
      throw err;
    }
  }

  if (new_password) {
    if (new_password.length < 4) return res.status(400).json({ error: 'Password must be at least 4 characters' });
    db.prepare('UPDATE users SET password = ? WHERE id = ?').run(hashPassword(new_password), req.user.id);
  }

  const updated = db.prepare('SELECT id, name FROM users WHERE id = ?').get(req.user.id);
  res.json({ user: { id: updated.id, name: updated.name, isSuperAdmin: false } });
});

// ===== GAME ROUTES =====

// List my games
app.get('/api/games', auth, (req, res) => {
  if (req.user.isSuperAdmin) {
    const games = db.prepare('SELECT * FROM games ORDER BY created_at DESC').all();
    return res.json(games);
  }
  const games = db.prepare(`
    SELECT g.*, gp.is_admin as my_is_admin,
      (SELECT COUNT(*) FROM game_players WHERE game_id = g.id) as player_count
    FROM games g
    JOIN game_players gp ON gp.game_id = g.id AND gp.user_id = ?
    ORDER BY g.created_at DESC
  `).all(req.user.id);
  res.json(games);
});

// Look up game by join code (public)
app.get('/api/games/by-code/:code', (req, res) => {
  const game = db.prepare('SELECT id, title, join_code, status FROM games WHERE join_code = ?').get(req.params.code.toUpperCase());
  if (!game) return res.status(404).json({ error: 'Game not found' });
  res.json(game);
});

// Create game
app.post('/api/games', auth, (req, res) => {
  if (req.user.isSuperAdmin) return res.status(403).json({ error: 'Super admin cannot create games' });

  const { title, seedActivities } = req.body;
  if (!title?.trim()) return res.status(400).json({ error: 'Title is required' });

  const joinCode = generateJoinCode();
  const result = db.prepare(
    "INSERT INTO games (title, join_code, created_by) VALUES (?, ?, ?)"
  ).run(title.trim(), joinCode, req.user.id);

  const gameId = result.lastInsertRowid;

  // Add creator as game admin player
  db.prepare('INSERT INTO game_players (game_id, user_id, is_admin) VALUES (?, ?, 1)').run(gameId, req.user.id);

  if (seedActivities) {
    seedGameActivities(gameId);
  }

  const game = db.prepare('SELECT * FROM games WHERE id = ?').get(gameId);
  res.status(201).json(game);
});

// Get single game (members or public for basic info)
app.get('/api/games/:id', (req, res) => {
  const game = db.prepare('SELECT * FROM games WHERE id = ?').get(req.params.id);
  if (!game) return res.status(404).json({ error: 'Game not found' });
  res.json(game);
});

// Join game by code
app.post('/api/games/join', auth, (req, res) => {
  if (req.user.isSuperAdmin) return res.status(403).json({ error: 'Super admin cannot join games' });

  const { code } = req.body;
  if (!code) return res.status(400).json({ error: 'Join code is required' });

  const game = db.prepare('SELECT * FROM games WHERE join_code = ?').get(code.toUpperCase());
  if (!game) return res.status(404).json({ error: 'Invalid join code' });
  if (game.status === 'ended') return res.status(400).json({ error: 'This game has ended' });

  try {
    db.prepare('INSERT INTO game_players (game_id, user_id) VALUES (?, ?)').run(game.id, req.user.id);
  } catch (err) {
    if (err.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      // Already a member - just return the game
      return res.json(game);
    }
    throw err;
  }

  res.json(game);
});

// End game
app.post('/api/games/:id/end', requireGameAdmin, (req, res) => {
  const game = db.prepare('SELECT * FROM games WHERE id = ?').get(req.params.id);
  if (!game) return res.status(404).json({ error: 'Game not found' });
  if (game.status === 'ended') return res.status(400).json({ error: 'Game already ended' });

  const { winner_id } = req.body;
  if (winner_id) {
    const winner = db.prepare('SELECT id FROM users WHERE id = ?').get(winner_id);
    if (!winner) return res.status(400).json({ error: 'Winner not found' });
    const gp = db.prepare('SELECT id FROM game_players WHERE game_id = ? AND user_id = ?').get(req.params.id, winner_id);
    if (!gp) return res.status(400).json({ error: 'Winner must be a game member' });
  }

  db.prepare("UPDATE games SET status='ended', ended_at=datetime('now'), winner_id=? WHERE id=?").run(winner_id || null, req.params.id);
  res.json(db.prepare('SELECT * FROM games WHERE id = ?').get(req.params.id));
});

// Reactivate game (game admin or super admin)
app.post('/api/games/:id/reactivate', requireGameAdmin, (req, res) => {
  db.prepare("UPDATE games SET status='active', ended_at=NULL, winner_id=NULL WHERE id=?").run(req.params.id);
  res.json(db.prepare('SELECT * FROM games WHERE id = ?').get(req.params.id));
});

// Get game players
app.get('/api/games/:id/players', (req, res) => {
  const players = db.prepare(`
    SELECT u.id, u.name, gp.is_admin, gp.joined_at,
      COALESCE((SELECT SUM(a.points) FROM score_claims sc JOIN activities a ON sc.activity_id = a.id
        WHERE sc.user_id = u.id AND sc.game_id = ? AND sc.status = 'confirmed'), 0) as total_points
    FROM game_players gp
    JOIN users u ON gp.user_id = u.id
    WHERE gp.game_id = ?
    ORDER BY u.name
  `).all(req.params.id, req.params.id);
  res.json(players);
});

// Toggle player admin status (game admin or super admin)
app.patch('/api/games/:gameId/players/:userId/admin', requireGameAdmin, (req, res) => {
  const { gameId, userId } = req.params;
  const { is_admin } = req.body;
  if (is_admin === undefined) return res.status(400).json({ error: 'is_admin is required' });

  const gp = db.prepare('SELECT * FROM game_players WHERE game_id = ? AND user_id = ?').get(gameId, userId);
  if (!gp) return res.status(404).json({ error: 'Player not in this game' });

  db.prepare('UPDATE game_players SET is_admin = ? WHERE game_id = ? AND user_id = ?').run(is_admin ? 1 : 0, gameId, userId);
  res.json({ success: true });
});

// Remove player from game (game admin or super admin)
app.delete('/api/games/:gameId/players/:userId', requireGameAdmin, (req, res) => {
  const { gameId, userId } = req.params;
  const gp = db.prepare('SELECT * FROM game_players WHERE game_id = ? AND user_id = ?').get(gameId, userId);
  if (!gp) return res.status(404).json({ error: 'Player not in this game' });

  db.prepare('DELETE FROM score_claims WHERE game_id = ? AND user_id = ?').run(gameId, userId);
  db.prepare('DELETE FROM game_players WHERE game_id = ? AND user_id = ?').run(gameId, userId);
  res.json({ success: true });
});

// ===== ACTIVITIES ROUTES (game-scoped) =====

app.get('/api/games/:id/activities', (req, res) => {
  const acts = db.prepare('SELECT * FROM activities WHERE game_id = ? ORDER BY category, points DESC').all(req.params.id);
  res.json(acts);
});

app.post('/api/games/:id/activities', requireGameAdmin, (req, res) => {
  const { name, category, points, description } = req.body;
  if (!name || !category || points === undefined) return res.status(400).json({ error: 'name, category, and points are required' });
  if (!['line', 'ecp_daily', 'ecp_unlimited', 'penalty'].includes(category)) return res.status(400).json({ error: 'Invalid category' });

  const result = db.prepare('INSERT INTO activities (game_id, name, category, points, description) VALUES (?, ?, ?, ?, ?)')
    .run(req.params.id, name.trim(), category, parseInt(points), description || null);
  res.status(201).json(db.prepare('SELECT * FROM activities WHERE id = ?').get(result.lastInsertRowid));
});

app.put('/api/games/:gameId/activities/:actId', requireGameAdmin, (req, res) => {
  const { gameId, actId } = req.params;
  const { name, category, points, description } = req.body;
  if (!name || !category || points === undefined) return res.status(400).json({ error: 'name, category, and points are required' });
  if (!['line', 'ecp_daily', 'ecp_unlimited', 'penalty'].includes(category)) return res.status(400).json({ error: 'Invalid category' });

  const act = db.prepare('SELECT * FROM activities WHERE id = ? AND game_id = ?').get(actId, gameId);
  if (!act) return res.status(404).json({ error: 'Activity not found' });

  db.prepare('UPDATE activities SET name=?, category=?, points=?, description=? WHERE id=?')
    .run(name.trim(), category, parseInt(points), description || null, actId);
  res.json(db.prepare('SELECT * FROM activities WHERE id = ?').get(actId));
});

app.delete('/api/games/:gameId/activities/:actId', requireGameAdmin, (req, res) => {
  const { gameId, actId } = req.params;
  const act = db.prepare('SELECT * FROM activities WHERE id = ? AND game_id = ?').get(actId, gameId);
  if (!act) return res.status(404).json({ error: 'Activity not found' });
  const claimCount = db.prepare('SELECT COUNT(*) as count FROM score_claims WHERE activity_id = ? AND game_id = ?').get(actId, gameId);
  if (claimCount.count > 0) return res.status(400).json({ error: 'Cannot delete activity with existing claims' });
  db.prepare('DELETE FROM activities WHERE id = ?').run(actId);
  res.json({ success: true });
});

// ===== CLAIMS ROUTES (game-scoped) =====

// Submit claim
app.post('/api/games/:id/claims', requireGameMember, (req, res) => {
  if (req.user.isSuperAdmin) return res.status(403).json({ error: 'Super admin cannot submit claims' });

  const gameId = parseInt(req.params.id);
  const game = db.prepare('SELECT * FROM games WHERE id = ?').get(gameId);
  if (!game) return res.status(404).json({ error: 'Game not found' });
  if (game.status === 'ended') return res.status(400).json({ error: 'This game has ended' });

  const { activity_id, notes } = req.body;
  if (!activity_id) return res.status(400).json({ error: 'activity_id is required' });

  const activity = db.prepare('SELECT * FROM activities WHERE id = ? AND game_id = ?').get(activity_id, gameId);
  if (!activity) return res.status(404).json({ error: 'Activity not found' });

  if (activity.category === 'ecp_daily') {
    const existing = db.prepare(`
      SELECT id FROM score_claims
      WHERE user_id = ? AND activity_id = ? AND game_id = ? AND status != 'denied'
      AND date(claimed_at) = date('now')
    `).get(req.user.id, activity_id, gameId);
    if (existing) return res.status(400).json({ error: 'This daily activity has already been claimed today' });
  }

  const result = db.prepare('INSERT INTO score_claims (game_id, user_id, activity_id, notes) VALUES (?, ?, ?, ?)')
    .run(gameId, req.user.id, activity_id, notes || null);

  const claim = db.prepare(`
    SELECT sc.*, u.name as player_name, a.name as activity_name, a.points, a.category
    FROM score_claims sc
    JOIN users u ON sc.user_id = u.id
    JOIN activities a ON sc.activity_id = a.id
    WHERE sc.id = ?
  `).get(result.lastInsertRowid);

  res.status(201).json(claim);
});

// Get pending claims (public)
app.get('/api/games/:id/pending-claims', (req, res) => {
  const claims = db.prepare(`
    SELECT sc.id, sc.user_id, u.name as player_name, a.name as activity_name, a.points, a.category, sc.notes, sc.claimed_at
    FROM score_claims sc
    JOIN users u ON sc.user_id = u.id
    JOIN activities a ON sc.activity_id = a.id
    WHERE sc.game_id = ? AND sc.status = 'pending'
    ORDER BY sc.claimed_at DESC
  `).all(req.params.id);
  res.json(claims);
});

// Get all claims for game (member auth)
app.get('/api/games/:id/claims', requireGameMember, (req, res) => {
  const { status } = req.query;
  let query = `
    SELECT sc.*, u.name as player_name, a.name as activity_name, a.points, a.category,
           cu.name as confirmed_by_name
    FROM score_claims sc
    JOIN users u ON sc.user_id = u.id
    JOIN activities a ON sc.activity_id = a.id
    LEFT JOIN users cu ON sc.confirmed_by = cu.id
    WHERE sc.game_id = ?
  `;
  const params = [req.params.id];
  if (status) { query += ' AND sc.status = ?'; params.push(status); }
  query += ' ORDER BY sc.claimed_at DESC';
  res.json(db.prepare(query).all(...params));
});

// Confirm/deny claim (game member - not own claim)
app.patch('/api/games/:gameId/claims/:claimId', requireGameMember, (req, res) => {
  if (req.user.isSuperAdmin) return res.status(403).json({ error: 'Super admin cannot confirm claims' });

  const { gameId, claimId } = req.params;
  const { status } = req.body;

  if (!['confirmed', 'denied'].includes(status)) return res.status(400).json({ error: 'Status must be confirmed or denied' });

  const claim = db.prepare('SELECT * FROM score_claims WHERE id = ? AND game_id = ?').get(claimId, gameId);
  if (!claim) return res.status(404).json({ error: 'Claim not found' });
  if (claim.status !== 'pending') return res.status(400).json({ error: 'Claim already resolved' });
  if (claim.user_id === req.user.id) return res.status(400).json({ error: 'Cannot confirm your own claim' });

  db.prepare("UPDATE score_claims SET status=?, confirmed_by=?, confirmed_at=datetime('now') WHERE id=?")
    .run(status, req.user.id, claimId);
  res.json({ success: true });
});

// Delete claim (game admin or super admin)
app.delete('/api/games/:gameId/claims/:claimId', requireGameAdmin, (req, res) => {
  const { gameId, claimId } = req.params;
  const claim = db.prepare('SELECT * FROM score_claims WHERE id = ? AND game_id = ?').get(claimId, gameId);
  if (!claim) return res.status(404).json({ error: 'Claim not found' });
  db.prepare('DELETE FROM score_claims WHERE id = ?').run(claimId);
  res.json({ success: true });
});

// ===== LEADERBOARD (public) =====

app.get('/api/games/:id/leaderboard', (req, res) => {
  const game = db.prepare('SELECT * FROM games WHERE id = ?').get(req.params.id);
  if (!game) return res.status(404).json({ error: 'Game not found' });

  const rows = db.prepare(`
    SELECT u.id, u.name,
      COALESCE(SUM(a.points), 0) AS total_points,
      COUNT(sc.id) AS total_claims,
      ? as winner_id
    FROM game_players gp
    JOIN users u ON gp.user_id = u.id
    LEFT JOIN score_claims sc ON sc.user_id = u.id AND sc.game_id = ? AND sc.status = 'confirmed'
    LEFT JOIN activities a ON sc.activity_id = a.id
    WHERE gp.game_id = ?
    GROUP BY u.id
    ORDER BY total_points DESC
  `).all(game.winner_id, req.params.id, req.params.id);

  res.json({ game, rows });
});

// Public: a player's confirmed claims in a game
app.get('/api/games/:gameId/players/:userId/claims', (req, res) => {
  const { gameId, userId } = req.params;
  const claims = db.prepare(`
    SELECT sc.id, a.name as activity_name, a.points, a.category, sc.notes, sc.claimed_at, sc.confirmed_at
    FROM score_claims sc
    JOIN activities a ON sc.activity_id = a.id
    WHERE sc.user_id = ? AND sc.game_id = ? AND sc.status = 'confirmed'
    ORDER BY sc.confirmed_at DESC
  `).all(userId, gameId);
  res.json(claims);
});

// ===== SUPER ADMIN ROUTES =====

app.get('/api/admin/games', requireSuperAdmin, (req, res) => {
  const games = db.prepare(`
    SELECT g.*,
      (SELECT COUNT(*) FROM game_players WHERE game_id = g.id) as player_count,
      (SELECT COUNT(*) FROM score_claims WHERE game_id = g.id) as claim_count,
      u.name as created_by_name
    FROM games g
    LEFT JOIN users u ON g.created_by = u.id
    ORDER BY g.created_at DESC
  `).all();
  res.json(games);
});

app.get('/api/admin/users', requireSuperAdmin, (req, res) => {
  const users = db.prepare(`
    SELECT u.*,
      (SELECT COUNT(*) FROM game_players WHERE user_id = u.id) as game_count
    FROM users u
    ORDER BY u.name
  `).all();
  res.json(users);
});

app.delete('/api/admin/users/:id', requireSuperAdmin, (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  db.prepare('DELETE FROM score_claims WHERE user_id = ?').run(req.params.id);
  db.prepare('DELETE FROM game_players WHERE user_id = ?').run(req.params.id);
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(req.params.id);
  db.prepare('DELETE FROM users WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

// ===== SPA FALLBACK =====
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`GNAR Tracker running at http://localhost:${PORT}`);
});

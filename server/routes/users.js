const express = require('express');
const router = express.Router();
const db = require('../database');
const bcrypt = require('bcryptjs');
const { authenticate, requireMinRole, requireRole } = require('../middleware/auth');

router.use(authenticate);

// GET /api/users
router.get('/', requireMinRole('team_leader'), (req, res) => {
  const { team_id, role } = req.query;
  const user = req.user;
  let query = `
    SELECT u.id, u.username, u.full_name, u.email, u.role, u.team_id, u.is_active, u.created_at, t.name as team_name
    FROM users u LEFT JOIN teams t ON u.team_id = t.id WHERE 1=1
  `;
  const params = [];

  if (user.role === 'team_leader') { query += ' AND u.team_id = ?'; params.push(user.team_id); }
  else if (team_id) { query += ' AND u.team_id = ?'; params.push(team_id); }
  if (role) { query += ' AND u.role = ?'; params.push(role); }

  query += ' ORDER BY u.full_name';
  res.json(db.prepare(query).all(...params));
});

// GET /api/users/:id
router.get('/:id', requireMinRole('team_leader'), (req, res) => {
  const u = db.prepare(`
    SELECT u.id, u.username, u.full_name, u.email, u.role, u.team_id, u.is_active, u.created_at, t.name as team_name
    FROM users u LEFT JOIN teams t ON u.team_id = t.id WHERE u.id = ?
  `).get(req.params.id);
  if (!u) return res.status(404).json({ error: 'User not found' });
  res.json(u);
});

// POST /api/users
router.post('/', requireRole('super_admin'), (req, res) => {
  const { username, password, full_name, email, role, team_id } = req.body;
  if (!username || !password || !full_name || !role) return res.status(400).json({ error: 'Required fields missing' });
  if (!['super_admin','manager','team_leader','employee'].includes(role)) return res.status(400).json({ error: 'Invalid role' });
  try {
    const hash = bcrypt.hashSync(password, 10);
    const result = db.prepare('INSERT INTO users (username, password_hash, full_name, email, role, team_id) VALUES (?,?,?,?,?,?)').run(username, hash, full_name, email || null, role, team_id || null);
    const user = db.prepare('SELECT id, username, full_name, email, role, team_id FROM users WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json(user);
  } catch (e) {
    if (e.message.includes('UNIQUE')) return res.status(400).json({ error: 'Username or email already exists' });
    throw e;
  }
});

// PUT /api/users/:id
router.put('/:id', requireRole('super_admin'), (req, res) => {
  const { full_name, email, role, team_id, is_active, password } = req.body;
  const u = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!u) return res.status(404).json({ error: 'User not found' });

  const updates = {
    full_name: full_name ?? u.full_name,
    email: email ?? u.email,
    role: role ?? u.role,
    team_id: team_id !== undefined ? team_id : u.team_id,
    is_active: is_active !== undefined ? is_active : u.is_active,
    password_hash: password ? bcrypt.hashSync(password, 10) : u.password_hash
  };

  db.prepare('UPDATE users SET full_name=?, email=?, role=?, team_id=?, is_active=?, password_hash=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')
    .run(updates.full_name, updates.email, updates.role, updates.team_id, updates.is_active, updates.password_hash, req.params.id);

  res.json(db.prepare('SELECT id, username, full_name, email, role, team_id, is_active FROM users WHERE id=?').get(req.params.id));
});

// DELETE /api/users/:id
router.delete('/:id', requireRole('super_admin'), (req, res) => {
  if (parseInt(req.params.id) === req.user.id) return res.status(400).json({ error: 'Cannot delete yourself' });
  db.prepare('UPDATE users SET is_active = 0 WHERE id = ?').run(req.params.id);
  res.json({ message: 'User deactivated' });
});

module.exports = router;

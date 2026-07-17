const express = require('express');
const router = express.Router();
const db = require('../database');
const { authenticate, requireMinRole, requireRole } = require('../middleware/auth');

router.use(authenticate);

// GET /api/teams
router.get('/', (req, res) => {
  const teams = db.prepare(`
    SELECT t.*, COUNT(u.id) as member_count
    FROM teams t LEFT JOIN users u ON t.id = u.team_id AND u.is_active = 1
    GROUP BY t.id ORDER BY t.name
  `).all();
  res.json(teams);
});

// GET /api/teams/:id
router.get('/:id', (req, res) => {
  const team = db.prepare('SELECT * FROM teams WHERE id = ?').get(req.params.id);
  if (!team) return res.status(404).json({ error: 'Team not found' });
  const members = db.prepare('SELECT id, username, full_name, email, role FROM users WHERE team_id = ? AND is_active = 1 ORDER BY full_name').all(req.params.id);
  res.json({ ...team, members });
});

// POST /api/teams
router.post('/', requireRole('super_admin'), (req, res) => {
  const { name, description } = req.body;
  if (!name) return res.status(400).json({ error: 'Team name required' });
  try {
    const result = db.prepare('INSERT INTO teams (name, description) VALUES (?, ?)').run(name, description || '');
    res.status(201).json(db.prepare('SELECT * FROM teams WHERE id = ?').get(result.lastInsertRowid));
  } catch (e) {
    if (e.message.includes('UNIQUE')) return res.status(400).json({ error: 'Team name already exists' });
    throw e;
  }
});

// PUT /api/teams/:id
router.put('/:id', requireRole('super_admin'), (req, res) => {
  const { name, description } = req.body;
  const team = db.prepare('SELECT * FROM teams WHERE id = ?').get(req.params.id);
  if (!team) return res.status(404).json({ error: 'Team not found' });
  db.prepare('UPDATE teams SET name = ?, description = ? WHERE id = ?').run(name ?? team.name, description ?? team.description, req.params.id);
  res.json(db.prepare('SELECT * FROM teams WHERE id = ?').get(req.params.id));
});

// DELETE /api/teams/:id
router.delete('/:id', requireRole('super_admin'), (req, res) => {
  const team = db.prepare('SELECT * FROM teams WHERE id = ?').get(req.params.id);
  if (!team) return res.status(404).json({ error: 'Team not found' });
  db.prepare('UPDATE users SET team_id = NULL WHERE team_id = ?').run(req.params.id);
  db.prepare('DELETE FROM teams WHERE id = ?').run(req.params.id);
  res.json({ message: 'Team deleted' });
});

module.exports = router;

const express = require('express');
const router = express.Router();
const db = require('../database');
const { authenticate, requireMinRole } = require('../middleware/auth');

router.use(authenticate);

// ── Helper: check if user can access a template ───────────────────────────────
function canAccess(user, tpl) {
  if (user.role === 'super_admin' || user.role === 'manager') return true;
  if (tpl.created_by === user.id) return true;                  // own template
  if (tpl.is_shared && tpl.team_id === user.team_id) return true; // shared in team
  return false;
}

// GET /api/templates – list templates visible to current user
router.get('/', (req, res) => {
  const user = req.user;
  let rows;

  if (user.role === 'super_admin' || user.role === 'manager') {
    // See everything
    rows = db.prepare(`
      SELECT t.*, u.full_name as creator_name, tm.name as team_name
      FROM task_templates t
      JOIN users u ON t.created_by = u.id
      LEFT JOIN teams tm ON t.team_id = tm.id
      ORDER BY t.is_shared DESC, t.title
    `).all();
  } else {
    // Personal templates + shared templates of own team
    rows = db.prepare(`
      SELECT t.*, u.full_name as creator_name, tm.name as team_name
      FROM task_templates t
      JOIN users u ON t.created_by = u.id
      LEFT JOIN teams tm ON t.team_id = tm.id
      WHERE t.created_by = ?
         OR (t.is_shared = 1 AND t.team_id = ?)
      ORDER BY t.is_shared DESC, t.title
    `).all(user.id, user.team_id);
  }
  res.json(rows);
});

// POST /api/templates – create template
router.post('/', (req, res) => {
  const { title, description, priority, is_shared } = req.body;
  const user = req.user;
  if (!title) return res.status(400).json({ error: 'Title is required' });

  // Only team_leader+ can create shared templates
  const shared = (is_shared && ['super_admin','manager','team_leader'].includes(user.role)) ? 1 : 0;

  const result = db.prepare(`
    INSERT INTO task_templates (created_by, team_id, title, description, priority, is_shared)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(user.id, user.team_id || null, title, description || '', priority || 'medium', shared);

  res.status(201).json(db.prepare('SELECT * FROM task_templates WHERE id = ?').get(result.lastInsertRowid));
});

// PUT /api/templates/:id
router.put('/:id', (req, res) => {
  const tpl = db.prepare('SELECT * FROM task_templates WHERE id = ?').get(req.params.id);
  if (!tpl) return res.status(404).json({ error: 'Template not found' });
  if (!canAccess(req.user, tpl) || (tpl.created_by !== req.user.id && req.user.role === 'employee'))
    return res.status(403).json({ error: 'Access denied' });

  const { title, description, priority, is_shared } = req.body;
  const shared = (is_shared !== undefined) ? (is_shared ? 1 : 0) : tpl.is_shared;

  db.prepare(`
    UPDATE task_templates SET title=?, description=?, priority=?, is_shared=? WHERE id=?
  `).run(title ?? tpl.title, description ?? tpl.description, priority ?? tpl.priority, shared, req.params.id);

  res.json(db.prepare('SELECT * FROM task_templates WHERE id = ?').get(req.params.id));
});

// DELETE /api/templates/:id
router.delete('/:id', (req, res) => {
  const tpl = db.prepare('SELECT * FROM task_templates WHERE id = ?').get(req.params.id);
  if (!tpl) return res.status(404).json({ error: 'Template not found' });
  if (tpl.created_by !== req.user.id && !['super_admin','manager'].includes(req.user.role))
    return res.status(403).json({ error: 'Access denied' });

  db.prepare('DELETE FROM task_templates WHERE id = ?').run(req.params.id);
  res.json({ message: 'Template deleted' });
});

// POST /api/templates/:id/use – create a task FROM a template (returns template data)
router.get('/:id/use', (req, res) => {
  const tpl = db.prepare('SELECT * FROM task_templates WHERE id = ?').get(req.params.id);
  if (!tpl) return res.status(404).json({ error: 'Template not found' });
  if (!canAccess(req.user, tpl)) return res.status(403).json({ error: 'Access denied' });
  res.json(tpl);
});

module.exports = router;

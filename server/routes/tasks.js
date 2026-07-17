const express = require('express');
const router = express.Router();
const db = require('../database');
const { authenticate, requireMinRole } = require('../middleware/auth');

// All routes require authentication
router.use(authenticate);

// GET /api/tasks – Get tasks (filtered by role)
router.get('/', (req, res) => {
  const { date, status, priority, user_id } = req.query;
  const user = req.user;

  let query = `
    SELECT t.*, u.full_name, u.username, tm.name as team_name
    FROM tasks t
    JOIN users u ON t.user_id = u.id
    LEFT JOIN teams tm ON u.team_id = tm.id
    WHERE 1=1
  `;
  const params = [];

  // Role-based filtering
  if (user.role === 'employee') {
    query += ' AND t.user_id = ?'; params.push(user.id);
  } else if (user.role === 'team_leader') {
    query += ' AND u.team_id = ?'; params.push(user.team_id);
  } else if (user.role === 'manager' || user.role === 'super_admin') {
    if (user_id) { query += ' AND t.user_id = ?'; params.push(user_id); }
  }

  if (date) { query += ' AND t.task_date = ?'; params.push(date); }
  if (status) { query += ' AND t.status = ?'; params.push(status); }
  if (priority) { query += ' AND t.priority = ?'; params.push(priority); }

  query += ' ORDER BY t.created_at DESC';
  const tasks = db.prepare(query).all(...params);
  res.json(tasks);
});

// GET /api/tasks/:id
router.get('/:id', (req, res) => {
  const task = db.prepare(`
    SELECT t.*, u.full_name, u.username, tm.name as team_name
    FROM tasks t JOIN users u ON t.user_id = u.id
    LEFT JOIN teams tm ON u.team_id = tm.id
    WHERE t.id = ?
  `).get(req.params.id);
  if (!task) return res.status(404).json({ error: 'Task not found' });
  if (req.user.role === 'employee' && task.user_id !== req.user.id)
    return res.status(403).json({ error: 'Access denied' });
  res.json(task);
});

// POST /api/tasks
router.post('/', (req, res) => {
  const { title, description, status, priority, due_date, task_date, target_user_id } = req.body;
  if (!title) return res.status(400).json({ error: 'Title is required' });

  const userId = (req.user.role !== 'employee' && target_user_id) ? target_user_id : req.user.id;

  const result = db.prepare(`
    INSERT INTO tasks (user_id, title, description, status, priority, due_date, task_date, start_time, end_time, actual_minutes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(userId, title, description || '', status || 'todo', priority || 'medium', due_date || null,
    task_date || new Date().toISOString().split('T')[0],
    req.body.start_time || null, req.body.end_time || null, req.body.actual_minutes || 0);

  const task = db.prepare('SELECT * FROM tasks WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json(task);
});

// PUT /api/tasks/:id
router.put('/:id', (req, res) => {
  const task = db.prepare('SELECT * FROM tasks WHERE id = ?').get(req.params.id);
  if (!task) return res.status(404).json({ error: 'Task not found' });
  if (req.user.role === 'employee' && task.user_id !== req.user.id)
    return res.status(403).json({ error: 'Access denied' });

  const { title, description, status, priority, due_date, task_date, start_time, end_time, actual_minutes } = req.body;

  // Auto-calculate actual_minutes if start_time & end_time provided
  let mins = actual_minutes !== undefined ? actual_minutes : task.actual_minutes;
  const st = start_time !== undefined ? start_time : task.start_time;
  const et = end_time !== undefined ? end_time : task.end_time;
  if (st && et && actual_minutes === undefined) {
    const [sh, sm] = st.split(':').map(Number);
    const [eh, em] = et.split(':').map(Number);
    const calc = (eh * 60 + em) - (sh * 60 + sm);
    if (calc > 0) mins = calc;
  }

  db.prepare(`
    UPDATE tasks SET title=?, description=?, status=?, priority=?, due_date=?, task_date=?,
      start_time=?, end_time=?, actual_minutes=?, updated_at=CURRENT_TIMESTAMP
    WHERE id=?
  `).run(
    title ?? task.title, description ?? task.description,
    status ?? task.status, priority ?? task.priority,
    due_date !== undefined ? due_date : task.due_date,
    task_date ?? task.task_date,
    st, et, mins, req.params.id
  );

  const updated = db.prepare('SELECT * FROM tasks WHERE id = ?').get(req.params.id);
  res.json(updated);
});

// PATCH /api/tasks/:id/status – Quick status update
router.patch('/:id/status', (req, res) => {
  const { status } = req.body;
  if (!['todo', 'in_progress', 'done'].includes(status))
    return res.status(400).json({ error: 'Invalid status' });

  const task = db.prepare('SELECT * FROM tasks WHERE id = ?').get(req.params.id);
  if (!task) return res.status(404).json({ error: 'Task not found' });
  if (req.user.role === 'employee' && task.user_id !== req.user.id)
    return res.status(403).json({ error: 'Access denied' });

  db.prepare('UPDATE tasks SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(status, req.params.id);
  res.json({ message: 'Status updated', status });
});

// DELETE /api/tasks/:id
router.delete('/:id', (req, res) => {
  const task = db.prepare('SELECT * FROM tasks WHERE id = ?').get(req.params.id);
  if (!task) return res.status(404).json({ error: 'Task not found' });
  if (req.user.role === 'employee' && task.user_id !== req.user.id)
    return res.status(403).json({ error: 'Access denied' });

  db.prepare('DELETE FROM tasks WHERE id = ?').run(req.params.id);
  res.json({ message: 'Task deleted' });
});

// GET /api/tasks/stats/today – Stats for today
router.get('/stats/today', (req, res) => {
  const today = new Date().toISOString().split('T')[0];
  let userId = req.user.id;
  if (req.query.user_id && req.user.role !== 'employee') userId = req.query.user_id;

  const stats = db.prepare(`
    SELECT 
      COUNT(*) as total,
      SUM(CASE WHEN status = 'done' THEN 1 ELSE 0 END) as done,
      SUM(CASE WHEN status = 'in_progress' THEN 1 ELSE 0 END) as in_progress,
      SUM(CASE WHEN status = 'todo' THEN 1 ELSE 0 END) as todo,
      SUM(CASE WHEN priority = 'high' THEN 1 ELSE 0 END) as high_priority
    FROM tasks WHERE user_id = ? AND task_date = ?
  `).get(userId, today);
  res.json(stats);
});

module.exports = router;

const express = require('express');
const router = express.Router();
const db = require('../database');
const { authenticate, requireMinRole } = require('../middleware/auth');
const XLSX = require('xlsx');

router.use(authenticate);

// GET /api/reports – List reports (role-based)
router.get('/', (req, res) => {
  const { date, date_from, date_to, user_id, team_id, status } = req.query;
  const user = req.user;

  let query = `
    SELECT r.*, u.full_name, u.username, u.role as user_role,
           t.name as team_name,
           rv.full_name as reviewer_name
    FROM daily_reports r
    JOIN users u ON r.user_id = u.id
    LEFT JOIN teams t ON u.team_id = t.id
    LEFT JOIN users rv ON r.reviewed_by = rv.id
    WHERE 1=1
  `;
  const params = [];

  if (user.role === 'employee') {
    query += ' AND r.user_id = ?'; params.push(user.id);
  } else if (user.role === 'team_leader') {
    query += ' AND u.team_id = ?'; params.push(user.team_id);
  } else {
    if (team_id) { query += ' AND u.team_id = ?'; params.push(team_id); }
    if (user_id) { query += ' AND r.user_id = ?'; params.push(user_id); }
  }

  if (date) { query += ' AND r.report_date = ?'; params.push(date); }
  if (date_from) { query += ' AND r.report_date >= ?'; params.push(date_from); }
  if (date_to) { query += ' AND r.report_date <= ?'; params.push(date_to); }
  if (status) { query += ' AND r.review_status = ?'; params.push(status); }

  query += ' ORDER BY r.report_date DESC, r.submitted_at DESC';
  const reports = db.prepare(query).all(...params);
  res.json(reports);
});

// GET /api/reports/my-today – Current user's today report
router.get('/my-today', (req, res) => {
  const today = new Date().toISOString().split('T')[0];
  const report = db.prepare('SELECT * FROM daily_reports WHERE user_id = ? AND report_date = ?').get(req.user.id, today);
  res.json(report || null);
});

// GET /api/reports/stats – Dashboard stats for admins
router.get('/stats', requireMinRole('team_leader'), (req, res) => {
  const { date, team_id } = req.query;
  const today = date || new Date().toISOString().split('T')[0];
  const user = req.user;

  let teamFilter = '';
  const params = [today];

  if (user.role === 'team_leader') {
    teamFilter = ' AND u.team_id = ?'; params.push(user.team_id);
  } else if (team_id) {
    teamFilter = ' AND u.team_id = ?'; params.push(team_id);
  }

  const stats = db.prepare(`
    SELECT 
      COUNT(DISTINCT u.id) as total_employees,
      COUNT(DISTINCT r.user_id) as submitted,
      SUM(CASE WHEN r.review_status = 'approved' THEN 1 ELSE 0 END) as approved,
      SUM(CASE WHEN r.review_status = 'pending' THEN 1 ELSE 0 END) as pending,
      SUM(CASE WHEN r.review_status = 'rejected' THEN 1 ELSE 0 END) as rejected
    FROM users u
    LEFT JOIN daily_reports r ON u.id = r.user_id AND r.report_date = ?
    WHERE u.role = 'employee' AND u.is_active = 1 ${teamFilter}
  `).get(...params);

  res.json({ date: today, ...stats, not_submitted: stats.total_employees - stats.submitted });
});

// GET /api/reports/:id
router.get('/:id', (req, res) => {
  const report = db.prepare(`
    SELECT r.*, u.full_name, u.username, u.role as user_role,
           t.name as team_name, rv.full_name as reviewer_name
    FROM daily_reports r
    JOIN users u ON r.user_id = u.id
    LEFT JOIN teams t ON u.team_id = t.id
    LEFT JOIN users rv ON r.reviewed_by = rv.id
    WHERE r.id = ?
  `).get(req.params.id);
  if (!report) return res.status(404).json({ error: 'Report not found' });
  if (req.user.role === 'employee' && report.user_id !== req.user.id)
    return res.status(403).json({ error: 'Access denied' });
  res.json(report);
});

// POST /api/reports – Submit or update daily report
router.post('/', (req, res) => {
  const { summary, tasks_done, tasks_in_progress, blockers, plan_tomorrow, work_hours, report_date } = req.body;
  const date = report_date || new Date().toISOString().split('T')[0];

  const existing = db.prepare('SELECT id FROM daily_reports WHERE user_id = ? AND report_date = ?').get(req.user.id, date);

  if (existing) {
    db.prepare(`
      UPDATE daily_reports SET summary=?, tasks_done=?, tasks_in_progress=?, blockers=?, plan_tomorrow=?, work_hours=?, submitted_at=CURRENT_TIMESTAMP, review_status='pending', reviewed_by=NULL, review_note=NULL, reviewed_at=NULL
      WHERE id=?
    `).run(summary, tasks_done, tasks_in_progress, blockers, plan_tomorrow, work_hours || 8, existing.id);
    return res.json(db.prepare('SELECT * FROM daily_reports WHERE id=?').get(existing.id));
  }

  const result = db.prepare(`
    INSERT INTO daily_reports (user_id, report_date, summary, tasks_done, tasks_in_progress, blockers, plan_tomorrow, work_hours)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(req.user.id, date, summary, tasks_done, tasks_in_progress, blockers, plan_tomorrow, work_hours || 8);

  res.status(201).json(db.prepare('SELECT * FROM daily_reports WHERE id=?').get(result.lastInsertRowid));
});

// PATCH /api/reports/:id/review – Review a report
router.patch('/:id/review', requireMinRole('team_leader'), (req, res) => {
  const { review_status, review_note } = req.body;
  if (!['approved', 'rejected'].includes(review_status))
    return res.status(400).json({ error: 'Invalid review status' });

  const report = db.prepare(`
    SELECT r.*, u.team_id FROM daily_reports r JOIN users u ON r.user_id = u.id WHERE r.id = ?
  `).get(req.params.id);
  if (!report) return res.status(404).json({ error: 'Report not found' });

  // Team leader can only review their team
  if (req.user.role === 'team_leader' && report.team_id !== req.user.team_id)
    return res.status(403).json({ error: 'Access denied' });

  db.prepare(`
    UPDATE daily_reports SET review_status=?, review_note=?, reviewed_by=?, reviewed_at=CURRENT_TIMESTAMP WHERE id=?
  `).run(review_status, review_note || '', req.user.id, req.params.id);

  res.json(db.prepare('SELECT * FROM daily_reports WHERE id=?').get(req.params.id));
});

// GET /api/reports/export/excel – Export to Excel
router.get('/export/excel', requireMinRole('team_leader'), (req, res) => {
  const { date_from, date_to, team_id } = req.query;
  const user = req.user;
  const params = [];
  let filter = 'WHERE 1=1';

  if (user.role === 'team_leader') { filter += ' AND u.team_id = ?'; params.push(user.team_id); }
  else if (team_id) { filter += ' AND u.team_id = ?'; params.push(team_id); }
  if (date_from) { filter += ' AND r.report_date >= ?'; params.push(date_from); }
  if (date_to) { filter += ' AND r.report_date <= ?'; params.push(date_to); }

  const reports = db.prepare(`
    SELECT r.report_date, u.full_name, u.username, t.name as team, r.summary, r.tasks_done, r.tasks_in_progress, r.blockers, r.plan_tomorrow, r.work_hours, r.review_status, rv.full_name as reviewed_by, r.review_note
    FROM daily_reports r JOIN users u ON r.user_id = u.id
    LEFT JOIN teams t ON u.team_id = t.id LEFT JOIN users rv ON r.reviewed_by = rv.id
    ${filter} ORDER BY r.report_date DESC, u.full_name
  `).all(...params);

  const ws = XLSX.utils.json_to_sheet(reports.map(r => ({
    'Ngày': r.report_date, 'Nhân viên': r.full_name, 'Username': r.username, 'Team': r.team,
    'Tóm tắt': r.summary, 'Đã hoàn thành': r.tasks_done, 'Đang làm': r.tasks_in_progress,
    'Blockers': r.blockers, 'Kế hoạch ngày mai': r.plan_tomorrow, 'Giờ làm': r.work_hours,
    'Trạng thái': r.review_status, 'Người duyệt': r.reviewed_by, 'Ghi chú duyệt': r.review_note
  })));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Báo cáo');
  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

  res.setHeader('Content-Disposition', `attachment; filename="bao-cao-${Date.now()}.xlsx"`);
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.send(buf);
});

module.exports = router;

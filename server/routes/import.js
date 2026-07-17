const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { parse } = require('csv-parse/sync');
const XLSX = require('xlsx');
const bcrypt = require('bcryptjs');
const db = require('../database');
const { authenticate, requireRole } = require('../middleware/auth');

const uploadDir = path.join(__dirname, '../uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: uploadDir,
  filename: (req, file, cb) => cb(null, `import_${Date.now()}${path.extname(file.originalname)}`)
});
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 } });

router.use(authenticate, requireRole('super_admin'));

function parseFile(filePath, mimetype, originalname) {
  const ext = path.extname(originalname).toLowerCase();
  if (ext === '.csv') {
    const content = fs.readFileSync(filePath, 'utf8');
    return parse(content, { columns: true, skip_empty_lines: true, trim: true });
  } else if (ext === '.xlsx' || ext === '.xls') {
    const wb = XLSX.readFile(filePath);
    const ws = wb.Sheets[wb.SheetNames[0]];
    return XLSX.utils.sheet_to_json(ws, { defval: '' });
  }
  throw new Error('Unsupported file format. Use CSV or Excel (.xlsx)');
}

function validateRow(row, index) {
  const errors = [];
  const required = ['username', 'full_name', 'role'];
  for (const f of required) {
    if (!row[f] || !String(row[f]).trim()) errors.push(`Row ${index + 1}: '${f}' is required`);
  }
  const validRoles = ['super_admin', 'manager', 'team_leader', 'employee'];
  if (row.role && !validRoles.includes(row.role)) errors.push(`Row ${index + 1}: invalid role '${row.role}'`);
  return errors;
}

// POST /api/import/preview
router.post('/preview', upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
  try {
    const rows = parseFile(req.file.path, req.file.mimetype, req.file.originalname);
    const allErrors = [];
    rows.forEach((row, i) => allErrors.push(...validateRow(row, i)));

    // Check duplicates in file
    const usernames = rows.map(r => r.username);
    const dupes = usernames.filter((u, i) => usernames.indexOf(u) !== i);
    if (dupes.length) allErrors.push(`Duplicate usernames in file: ${[...new Set(dupes)].join(', ')}`);

    const preview = rows.map((row, i) => {
      const existingUser = db.prepare('SELECT id, username FROM users WHERE username = ?').get(row.username);
      let team = null;
      if (row.team_name) {
        team = db.prepare('SELECT id, name FROM teams WHERE name = ?').get(row.team_name);
      }
      return {
        ...row,
        _index: i,
        _action: existingUser ? 'update' : 'create',
        _team_found: team ? true : (row.team_name ? false : null),
        _team_id: team ? team.id : null,
      };
    });

    fs.unlinkSync(req.file.path);
    res.json({ rows: preview, errors: allErrors, total: rows.length });
  } catch (e) {
    if (req.file && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
    res.status(400).json({ error: e.message });
  }
});

// POST /api/import/execute
router.post('/execute', (req, res) => {
  const { rows } = req.body;
  if (!rows || !Array.isArray(rows)) return res.status(400).json({ error: 'No data to import' });

  const results = { created: 0, updated: 0, errors: [] };

  const importMany = db.transaction(() => {
    for (const row of rows) {
      try {
        // Upsert team if needed
        let teamId = null;
        if (row.team_name) {
          let team = db.prepare('SELECT id FROM teams WHERE name = ?').get(row.team_name);
          if (!team) {
            const r = db.prepare('INSERT INTO teams (name) VALUES (?)').run(row.team_name);
            teamId = r.lastInsertRowid;
          } else {
            teamId = team.id;
          }
        }

        const username = String(row.username).trim();
        const password = row.password || 'Pass@123';
        const hash = bcrypt.hashSync(password, 10);
        const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(username);

        if (existing) {
          db.prepare('UPDATE users SET full_name=?, email=?, role=?, team_id=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')
            .run(row.full_name, row.email || null, row.role, teamId, existing.id);
          results.updated++;
        } else {
          db.prepare('INSERT INTO users (username, password_hash, full_name, email, role, team_id) VALUES (?,?,?,?,?,?)')
            .run(username, hash, row.full_name, row.email || null, row.role, teamId);
          results.created++;
        }
      } catch (e) {
        results.errors.push(`${row.username}: ${e.message}`);
      }
    }
  });

  importMany();
  res.json({ message: 'Import completed', ...results });
});

module.exports = router;

require('dotenv').config();
const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');

const DB_PATH = path.resolve(process.env.DB_PATH || './data/database.db');
const dbDir = path.dirname(DB_PATH);

let rawDb = null;       // sql.js Database instance
let internalDb = null;  // our wrapper object
let saveTimer = null;

// ── Persist to disk (debounced) ───────────────────────────────────────────────
function persistDb() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    if (!rawDb) return;
    try {
      if (!fs.existsSync(dbDir)) fs.mkdirSync(dbDir, { recursive: true });
      const data = rawDb.export();
      fs.writeFileSync(DB_PATH, Buffer.from(data));
    } catch (e) {
      console.error('DB save error:', e.message);
    }
  }, 300);
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function flattenParams(args) {
  if (!args || args.length === 0) return [];
  if (args.length === 1 && Array.isArray(args[0])) return args[0];
  return args;
}

// ── Statement wrapper (mimics better-sqlite3 PreparedStatement) ───────────────
function prepareStmt(sql) {
  return {
    run(...args) {
      const params = flattenParams(args);
      rawDb.run(sql, params);
      const rowsModified = rawDb.getRowsModified();
      const idRes = rawDb.exec('SELECT last_insert_rowid()');
      const lastInsertRowid = idRes[0]?.values[0]?.[0] ?? 0;
      persistDb();
      return { lastInsertRowid, changes: rowsModified };
    },
    get(...args) {
      const params = flattenParams(args);
      const stmt = rawDb.prepare(sql);
      try {
        if (params.length) stmt.bind(params);
        return stmt.step() ? stmt.getAsObject() : undefined;
      } finally {
        stmt.free();
      }
    },
    all(...args) {
      const params = flattenParams(args);
      const stmt = rawDb.prepare(sql);
      const results = [];
      try {
        if (params.length) stmt.bind(params);
        while (stmt.step()) results.push(stmt.getAsObject());
      } finally {
        stmt.free();
      }
      return results;
    }
  };
}

// ── db wrapper (same API as better-sqlite3) ───────────────────────────────────
const db = {
  prepare(sql)  { return prepareStmt(sql); },
  exec(sql)     { rawDb.exec(sql); persistDb(); },
  pragma()      { /* no-op for sql.js WASM */ },
  transaction(fn) {
    return function (...args) {
      rawDb.run('BEGIN');
      try {
        fn(...args);
        rawDb.run('COMMIT');
        persistDb();
      } catch (e) {
        rawDb.run('ROLLBACK');
        throw e;
      }
    };
  }
};

// ── Schema creation ───────────────────────────────────────────────────────────
function setupSchema() {
  rawDb.exec(`
    CREATE TABLE IF NOT EXISTS teams (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      description TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      email TEXT UNIQUE,
      role TEXT NOT NULL CHECK(role IN ('super_admin','manager','team_leader','employee')),
      team_id INTEGER REFERENCES teams(id),
      is_active INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id),
      title TEXT NOT NULL,
      description TEXT,
      status TEXT NOT NULL DEFAULT 'todo' CHECK(status IN ('todo','in_progress','done')),
      priority TEXT NOT NULL DEFAULT 'medium' CHECK(priority IN ('low','medium','high')),
      due_date TEXT,
      task_date TEXT NOT NULL DEFAULT (date('now','localtime')),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS daily_reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id),
      report_date TEXT NOT NULL DEFAULT (date('now','localtime')),
      summary TEXT,
      tasks_done TEXT,
      tasks_in_progress TEXT,
      blockers TEXT,
      plan_tomorrow TEXT,
      work_hours REAL DEFAULT 8,
      submitted_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      reviewed_by INTEGER REFERENCES users(id),
      review_status TEXT DEFAULT 'pending' CHECK(review_status IN ('pending','approved','rejected')),
      review_note TEXT,
      reviewed_at DATETIME,
      UNIQUE(user_id, report_date)
    );

    CREATE TABLE IF NOT EXISTS task_templates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      created_by INTEGER NOT NULL REFERENCES users(id),
      team_id INTEGER REFERENCES teams(id),
      title TEXT NOT NULL,
      description TEXT,
      priority TEXT NOT NULL DEFAULT 'medium' CHECK(priority IN ('low','medium','high')),
      is_shared INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // ── Migrations: add time-tracking columns to existing tasks table ──────────
  const timeMigrations = [
    'ALTER TABLE tasks ADD COLUMN start_time TEXT',
    'ALTER TABLE tasks ADD COLUMN end_time TEXT',
    'ALTER TABLE tasks ADD COLUMN actual_minutes INTEGER DEFAULT 0',
  ];
  for (const sql of timeMigrations) {
    try { rawDb.run(sql); } catch (_) { /* column already exists – skip */ }
  }
}

// ── Seed data ─────────────────────────────────────────────────────────────────
function seedData() {
  const adminExists = db.prepare("SELECT id FROM users WHERE role = 'super_admin'").get();
  if (adminExists) return;

  const adminUser = process.env.ADMIN_USERNAME || 'admin';
  const adminPass = process.env.ADMIN_PASSWORD || 'Admin@123';
  const adminEmail = process.env.ADMIN_EMAIL || 'admin@company.com';
  const adminFullName = process.env.ADMIN_FULL_NAME || 'Super Administrator';

  const hash = bcrypt.hashSync(adminPass, 10);
  
  db.prepare('INSERT OR IGNORE INTO teams (name, description) VALUES (?,?)').run('Administration','System Administration Team');
  const adminTeam = db.prepare("SELECT id FROM teams WHERE name = 'Administration'").get();

  db.prepare('INSERT OR IGNORE INTO users (username,password_hash,full_name,email,role,team_id) VALUES (?,?,?,?,?,?)')
    .run(adminUser, hash, adminFullName, adminEmail, 'super_admin', adminTeam.id);

  persistDb();
  console.log('✅ Database initialized with Super Admin account.');
  console.log(`   Admin Username: ${adminUser}`);
  console.log(`   Admin Email:    ${adminEmail}`);
}

// ── Public init (called once at startup) ──────────────────────────────────────
async function initDatabase() {
  const SQL = await initSqlJs({
    locateFile: file => path.join(__dirname, '../node_modules/sql.js/dist/', file)
  });

  if (!fs.existsSync(dbDir)) fs.mkdirSync(dbDir, { recursive: true });

  if (fs.existsSync(DB_PATH)) {
    rawDb = new SQL.Database(fs.readFileSync(DB_PATH));
    console.log('📂 Loaded existing database');
  } else {
    rawDb = new SQL.Database();
    console.log('🆕 Created new database');
  }

  setupSchema();
  seedData();
  persistDb();
  return db;
}

module.exports = db;
module.exports.initDatabase = initDatabase;

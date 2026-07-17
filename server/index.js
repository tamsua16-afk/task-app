require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, '../public')));

// API Routes
app.use('/api/auth',      require('./routes/auth'));
app.use('/api/tasks',     require('./routes/tasks'));
app.use('/api/reports',   require('./routes/reports'));
app.use('/api/teams',     require('./routes/teams'));
app.use('/api/users',     require('./routes/users'));
app.use('/api/import',    require('./routes/import'));
app.use('/api/templates', require('./routes/templates'));

// Health check
app.get('/api/health', (req, res) => res.json({ status: 'ok', time: new Date().toISOString() }));

// SPA fallback
app.get('*', (req, res) => {
  if (!req.path.startsWith('/api')) {
    res.sendFile(path.join(__dirname, '../public/index.html'));
  } else {
    res.status(404).json({ error: 'API route not found' });
  }
});

// Global error handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Internal server error', message: err.message });
});

// ── Bootstrap: init DB first, then listen ──────────────────────────────────────
async function start() {
  try {
    console.log('⏳ Initializing database...');
    const { initDatabase } = require('./database');
    await initDatabase();

    app.listen(PORT, () => {
      console.log(`\n🚀 Daily Task Track running at http://localhost:${PORT}`);
      console.log(`🔑 Super Admin credentials loaded from environment variables or defaults.\n`);
    });
  } catch (err) {
    console.error('❌ Failed to start server:', err.message);
    process.exit(1);
  }
}

start();

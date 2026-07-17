// =====================================================
// Employee Dashboard Page
// =====================================================

async function renderDashboard() {
  const user = window.currentUser;
  const container = document.getElementById('page-container');
  const todayStr = today();
  const greetings = { morning: '🌅 Chào buổi sáng', afternoon: '☀️ Chào buổi chiều', evening: '🌙 Chào buổi tối' };
  const hour = new Date().getHours();
  const greeting = hour < 12 ? greetings.morning : hour < 18 ? greetings.afternoon : greetings.evening;

  container.innerHTML = `
    <div class="page-header">
      <button class="hamburger" id="hamburger-btn"><span></span><span></span><span></span></button>
      <h2 style="font-size:1rem">Dashboard</h2>
      <div style="margin-left:auto;font-size:0.8rem;color:var(--text-secondary)">${new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</div>
    </div>
    <div class="page-body fade-in">
      <div class="dashboard-hero">
        <div class="greeting">${greeting}, <strong>${escHtml(user.full_name)}</strong>!</div>
        <div class="date-info">Hôm nay là ${new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</div>
        <div class="hero-actions">
          <button class="btn btn-primary" id="btn-add-task"><i class="fa-solid fa-plus"></i> Thêm task</button>
          <button class="btn btn-secondary" id="btn-submit-report"><i class="fa-solid fa-paper-plane"></i> Nộp báo cáo</button>
        </div>
      </div>

      <!-- Stats -->
      <div class="stats-grid" id="stats-grid">
        <div class="stat-card" style="--stat-color:#6366f1;--stat-rgb:99,102,241">
          <div class="stat-icon">📋</div>
          <div class="stat-value" id="stat-total">–</div>
          <div class="stat-label">Tổng task hôm nay</div>
        </div>
        <div class="stat-card" style="--stat-color:#f59e0b;--stat-rgb:245,158,11">
          <div class="stat-icon">⚡</div>
          <div class="stat-value" id="stat-inprogress">–</div>
          <div class="stat-label">Đang thực hiện</div>
        </div>
        <div class="stat-card" style="--stat-color:#10b981;--stat-rgb:16,185,129">
          <div class="stat-icon">✅</div>
          <div class="stat-value" id="stat-done">–</div>
          <div class="stat-label">Hoàn thành</div>
        </div>
        <div class="stat-card" style="--stat-color:#ef4444;--stat-rgb:239,68,68">
          <div class="stat-icon">🔴</div>
          <div class="stat-value" id="stat-high">–</div>
          <div class="stat-label">Ưu tiên cao</div>
        </div>
      </div>

      <!-- Progress -->
      <div class="card mb-4">
        <div class="card-header">
          <h3>Tiến độ hôm nay</h3>
          <span id="progress-label" style="font-size:0.85rem;color:var(--text-secondary)">0%</span>
        </div>
        <div class="progress-bar"><div class="progress-fill" id="progress-fill" style="width:0%"></div></div>
      </div>

      <div class="grid-2" style="gap:20px">
        <!-- Today's tasks -->
        <div class="card">
          <div class="card-header">
            <h3>Task hôm nay</h3>
            <button class="btn btn-ghost btn-sm" onclick="window.router.navigate('tasks')">Xem tất cả →</button>
          </div>
          <div id="today-tasks-list"><div class="empty-state"><div class="empty-icon">📭</div><p>Chưa có task nào</p></div></div>
        </div>

        <!-- Report status -->
        <div class="card">
          <div class="card-header"><h3>Báo cáo ngày</h3></div>
          <div id="report-status-block">
            <div class="report-status-indicator not-submitted">
              <i class="fa-solid fa-clock"></i> Chưa nộp báo cáo hôm nay
            </div>
            <p style="font-size:0.8rem;color:var(--text-secondary);margin-top:12px">Hãy nộp báo cáo trước khi kết thúc ngày làm việc.</p>
          </div>
          <button class="btn btn-primary w-full mt-4" id="btn-report-now"><i class="fa-solid fa-paper-plane"></i> Nộp báo cáo ngay</button>
        </div>
      </div>
    </div>
  `;

  document.getElementById('hamburger-btn')?.addEventListener('click', () => {
    document.getElementById('sidebar').classList.toggle('open');
  });
  document.getElementById('btn-add-task')?.addEventListener('click', () => openTaskModal());
  document.getElementById('btn-submit-report')?.addEventListener('click', () => window.router.navigate('report'));
  document.getElementById('btn-report-now')?.addEventListener('click', () => window.router.navigate('report'));

  // Load data
  await Promise.all([loadDashboardStats(), loadTodayTasks(), loadTodayReport()]);
}

async function loadDashboardStats() {
  try {
    const stats = await api.get('/tasks/stats/today');
    document.getElementById('stat-total').textContent = stats.total || 0;
    document.getElementById('stat-inprogress').textContent = stats.in_progress || 0;
    document.getElementById('stat-done').textContent = stats.done || 0;
    document.getElementById('stat-high').textContent = stats.high_priority || 0;

    const pct = stats.total > 0 ? Math.round((stats.done / stats.total) * 100) : 0;
    document.getElementById('progress-fill').style.width = pct + '%';
    document.getElementById('progress-label').textContent = pct + '%';
  } catch {}
}

async function loadTodayTasks() {
  try {
    const tasks = await api.get('/tasks?date=' + today());
    const el = document.getElementById('today-tasks-list');
    if (!tasks.length) {
      el.innerHTML = `<div class="empty-state"><div class="empty-icon">📭</div><p>Chưa có task nào hôm nay</p></div>`;
      return;
    }
    el.innerHTML = `<div class="today-task-list">
      ${tasks.slice(0, 8).map(t => `
        <div class="today-task-item" onclick="openTaskModal(${JSON.stringify(t).replace(/"/g, '&quot;')})">
          <div class="task-checkbox ${t.status}" title="${statusName(t.status)}">
            ${t.status === 'done' ? '<i class="fa-solid fa-check" style="font-size:0.6rem"></i>' : ''}
          </div>
          <div class="task-name ${t.status === 'done' ? 'done-text' : ''}">${escHtml(t.title)}</div>
          <span class="badge badge-${t.priority === 'high' ? 'danger' : t.priority === 'medium' ? 'warning' : 'success'}" style="font-size:0.7rem">${priorityName(t.priority)}</span>
        </div>
      `).join('')}
    </div>`;
  } catch {}
}

async function loadTodayReport() {
  try {
    const report = await api.get('/reports/my-today');
    const el = document.getElementById('report-status-block');
    if (!report) return;
    const statusMap = {
      pending: 'pending',
      approved: 'approved',
      rejected: 'rejected'
    };
    const labelMap = {
      pending: '⏳ Đã nộp – Chờ duyệt',
      approved: '✅ Đã được duyệt',
      rejected: '❌ Bị từ chối – Cần nộp lại'
    };
    el.innerHTML = `
      <div class="report-status-indicator ${statusMap[report.review_status] || 'pending'}">
        <i class="fa-solid fa-circle-check"></i> ${labelMap[report.review_status] || 'Đã nộp'}
      </div>
      <div style="margin-top:12px;font-size:0.85rem;color:var(--text-secondary)">
        <strong>Nộp lúc:</strong> ${formatDateTime(report.submitted_at)}<br>
        ${report.review_note ? `<strong>Ghi chú:</strong> ${escHtml(report.review_note)}` : ''}
      </div>
    `;
  } catch {}
}

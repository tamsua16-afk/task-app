// =====================================================
// Admin Dashboard
// =====================================================

async function renderAdminDashboard() {
  const container = document.getElementById('page-container');
  const user = window.currentUser;
  container.innerHTML = `
    <div class="page-header">
      <button class="hamburger" id="hamburger-btn"><span></span><span></span><span></span></button>
      <h2 style="font-size:1rem">Admin Dashboard</h2>
      <div style="margin-left:auto;display:flex;gap:8px;align-items:center">
        <input type="date" class="form-control" id="admin-date-filter" value="${today()}" style="width:auto;font-size:0.8rem;padding:6px 12px">
        ${user.role !== 'team_leader' ? `
          <select class="form-control" id="admin-team-filter" style="width:auto;font-size:0.8rem;padding:6px 12px">
            <option value="">Tất cả team</option>
          </select>
        ` : ''}
      </div>
    </div>
    <div class="page-body fade-in">
      <!-- Overview stats -->
      <div class="stats-grid" id="admin-stats-grid">
        <div class="stat-card" style="--stat-color:#6366f1"><div class="stat-icon">👥</div><div class="stat-value" id="a-total">–</div><div class="stat-label">Tổng nhân viên</div></div>
        <div class="stat-card" style="--stat-color:#10b981"><div class="stat-icon">📤</div><div class="stat-value" id="a-submitted">–</div><div class="stat-label">Đã nộp báo cáo</div></div>
        <div class="stat-card" style="--stat-color:#f59e0b"><div class="stat-icon">⏳</div><div class="stat-value" id="a-pending">–</div><div class="stat-label">Chờ duyệt</div></div>
        <div class="stat-card" style="--stat-color:#ef4444"><div class="stat-icon">❌</div><div class="stat-value" id="a-notsubmit">–</div><div class="stat-label">Chưa nộp</div></div>
      </div>

      <!-- Team overview -->
      <h3 class="section-title mb-4">Tổng quan theo Team</h3>
      <div class="team-overview-grid" id="team-grid">
        <div style="grid-column:1/-1;text-align:center;padding:40px;color:var(--text-secondary)"><i class="fa-solid fa-spinner fa-spin"></i> Đang tải...</div>
      </div>

      <!-- Pending reports -->
      <h3 class="section-title mt-6 mb-4">Báo cáo chờ duyệt hôm nay</h3>
      <div class="card">
        <div class="table-wrapper">
          <table class="table">
            <thead><tr><th>Nhân viên</th><th>Team</th><th>Tóm tắt</th><th>Nộp lúc</th><th>Thao tác</th></tr></thead>
            <tbody id="pending-reports-body"><tr><td colspan="5" style="text-align:center;padding:24px;color:var(--text-secondary)">Đang tải...</td></tr></tbody>
          </table>
        </div>
      </div>
    </div>
  `;

  document.getElementById('hamburger-btn')?.addEventListener('click', () => document.getElementById('sidebar').classList.toggle('open'));
  document.getElementById('admin-date-filter').addEventListener('change', loadAdminData);

  if (user.role !== 'team_leader') {
    await loadTeamsForFilter();
    document.getElementById('admin-team-filter')?.addEventListener('change', loadAdminData);
  }

  await loadAdminData();
}

async function loadTeamsForFilter() {
  try {
    const teams = await api.get('/teams');
    const sel = document.getElementById('admin-team-filter');
    if (!sel) return;
    teams.forEach(t => {
      const opt = document.createElement('option');
      opt.value = t.id; opt.textContent = t.name;
      sel.appendChild(opt);
    });
  } catch {}
}

async function loadAdminData() {
  const date = document.getElementById('admin-date-filter')?.value || today();
  const teamId = document.getElementById('admin-team-filter')?.value || '';

  try {
    // Stats
    let statsUrl = '/reports/stats?date=' + date;
    if (teamId) statsUrl += '&team_id=' + teamId;
    const stats = await api.get(statsUrl);
    document.getElementById('a-total').textContent = stats.total_employees || 0;
    document.getElementById('a-submitted').textContent = stats.submitted || 0;
    document.getElementById('a-pending').textContent = stats.pending || 0;
    document.getElementById('a-notsubmit').textContent = stats.not_submitted || 0;

    // Teams
    const teams = await api.get('/teams');
    const teamGrid = document.getElementById('team-grid');
    if (!teams.length) { teamGrid.innerHTML = '<p>Không có team</p>'; return; }

    teamGrid.innerHTML = teams.filter(t => !teamId || t.id == teamId).map(t => `
      <div class="team-card">
        <div class="flex justify-between items-start mb-3">
          <div>
            <div class="team-name">${escHtml(t.name)}</div>
            <div class="team-meta">${t.member_count || 0} thành viên</div>
          </div>
        </div>
        <div class="team-stat"><span class="team-stat-label">Thành viên</span><span class="team-stat-value">${t.member_count || 0}</span></div>
        <button class="btn btn-ghost btn-sm w-full mt-3" onclick="window.router.navigate('admin-reports')">Xem báo cáo →</button>
      </div>
    `).join('');

    // Pending reports
    let reportUrl = `/reports?date=${date}&status=pending`;
    if (teamId) reportUrl += '&team_id=' + teamId;
    const reports = await api.get(reportUrl);
    const tbody = document.getElementById('pending-reports-body');
    if (!reports.length) {
      tbody.innerHTML = `<tr><td colspan="5"><div class="empty-state" style="padding:28px"><div class="empty-icon">✅</div><p>Không có báo cáo nào chờ duyệt</p></div></td></tr>`;
    } else {
      tbody.innerHTML = reports.map(r => `
        <tr>
          <td>
            <div class="flex items-center gap-2">
              <div class="user-row-avatar">${getInitials(r.full_name)}</div>
              <div><div style="font-weight:600">${escHtml(r.full_name)}</div><div style="font-size:0.75rem;color:var(--text-secondary)">@${r.username}</div></div>
            </div>
          </td>
          <td>${escHtml(r.team_name || '–')}</td>
          <td style="max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escHtml(r.summary || '–')}</td>
          <td style="white-space:nowrap;font-size:0.8rem">${formatDateTime(r.submitted_at)}</td>
          <td>
            <div class="flex gap-1">
              <button class="btn btn-success btn-sm" onclick="quickReview(${r.id},'approved')"><i class="fa-solid fa-check"></i></button>
              <button class="btn btn-danger btn-sm" onclick="quickReview(${r.id},'rejected')"><i class="fa-solid fa-xmark"></i></button>
              <button class="btn btn-ghost btn-sm" onclick="viewAdminReport(${r.id})"><i class="fa-solid fa-eye"></i></button>
            </div>
          </td>
        </tr>
      `).join('');
    }
  } catch (e) { toast.error('Lỗi', e.message); }
}

async function quickReview(id, status) {
  try {
    await api.patch('/reports/' + id + '/review', { review_status: status });
    toast.success(status === 'approved' ? 'Đã duyệt' : 'Đã từ chối', 'Báo cáo đã được cập nhật');
    loadAdminData();
  } catch (e) { toast.error('Lỗi', e.message); }
}

async function viewAdminReport(id) {
  try {
    const r = await api.get('/reports/' + id);
    modal.open({
      title: `📋 ${r.full_name} – ${r.report_date}`,
      size: 'lg',
      body: `
        <div class="flex items-center gap-2 mb-4">
          <div class="user-row-avatar">${getInitials(r.full_name)}</div>
          <div><strong>${escHtml(r.full_name)}</strong><br><span style="font-size:0.8rem;color:var(--text-secondary)">${escHtml(r.team_name||'–')} · ${roleName(r.user_role)}</span></div>
          <span class="badge status-${r.review_status} ml-auto">${statusName(r.review_status)}</span>
        </div>
        ${block('fa-pen','Tóm tắt',r.summary)}
        ${block('fa-circle-check','Đã hoàn thành',r.tasks_done)}
        ${block('fa-spinner','Đang thực hiện',r.tasks_in_progress)}
        ${block('fa-triangle-exclamation','Blockers',r.blockers)}
        ${block('fa-arrow-right','Kế hoạch ngày mai',r.plan_tomorrow)}
        ${r.review_status === 'pending' ? `
          <div style="margin-top:16px">
            <label class="form-label">Ghi chú duyệt (tuỳ chọn)</label>
            <textarea class="form-control" id="review-note-input" rows="2" placeholder="Nhập ghi chú..."></textarea>
          </div>
        ` : ''}
      `,
      footer: r.review_status === 'pending' ? `
        <button class="btn btn-secondary" onclick="modal.close()">Đóng</button>
        <button class="btn btn-danger" id="btn-reject-report"><i class="fa-solid fa-xmark"></i> Từ chối</button>
        <button class="btn btn-success" id="btn-approve-report"><i class="fa-solid fa-check"></i> Duyệt</button>
      ` : `<button class="btn btn-secondary" onclick="modal.close()">Đóng</button>`
    });
    document.getElementById('btn-approve-report')?.addEventListener('click', async () => {
      const note = document.getElementById('review-note-input')?.value || '';
      try { await api.patch('/reports/' + id + '/review', { review_status: 'approved', review_note: note }); toast.success('Đã duyệt'); modal.close(); loadAdminData(); } catch (e) { toast.error('Lỗi', e.message); }
    });
    document.getElementById('btn-reject-report')?.addEventListener('click', async () => {
      const note = document.getElementById('review-note-input')?.value || '';
      try { await api.patch('/reports/' + id + '/review', { review_status: 'rejected', review_note: note }); toast.success('Đã từ chối'); modal.close(); loadAdminData(); } catch (e) { toast.error('Lỗi', e.message); }
    });
  } catch (e) { toast.error('Lỗi', e.message); }
}
window.quickReview = quickReview;
window.viewAdminReport = viewAdminReport;

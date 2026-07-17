// =====================================================
// Admin Reports Page – View & Review All Reports
// =====================================================

async function renderAdminReports() {
  const container = document.getElementById('page-container');
  container.innerHTML = `
    <div class="page-header">
      <button class="hamburger" id="hamburger-btn"><span></span><span></span><span></span></button>
      <h2 style="font-size:1rem">Duyệt báo cáo</h2>
      <div style="margin-left:auto">
        <button class="btn btn-success btn-sm" id="btn-export-excel"><i class="fa-solid fa-file-excel"></i> Xuất Excel</button>
      </div>
    </div>
    <div class="page-body fade-in">
      <!-- Filters -->
      <div class="card mb-4">
        <div class="flex gap-3 flex-wrap items-center">
          <div class="form-group" style="margin:0;flex:0 0 auto">
            <input type="date" class="form-control" id="rf-from" style="padding:7px 12px;font-size:0.85rem" placeholder="Từ ngày">
          </div>
          <span style="color:var(--text-muted)">→</span>
          <div class="form-group" style="margin:0;flex:0 0 auto">
            <input type="date" class="form-control" id="rf-to" value="${today()}" style="padding:7px 12px;font-size:0.85rem">
          </div>
          <select class="form-control" id="rf-status" style="width:auto;padding:7px 12px;font-size:0.85rem">
            <option value="">Tất cả trạng thái</option>
            <option value="pending">⏳ Chờ duyệt</option>
            <option value="approved">✅ Đã duyệt</option>
            <option value="rejected">❌ Từ chối</option>
          </select>
          <select class="form-control" id="rf-team" style="width:auto;padding:7px 12px;font-size:0.85rem">
            <option value="">Tất cả team</option>
          </select>
          <button class="btn btn-primary btn-sm" id="btn-search-reports"><i class="fa-solid fa-search"></i> Lọc</button>
        </div>
      </div>

      <div class="card">
        <div class="table-wrapper">
          <table class="table">
            <thead><tr>
              <th>Ngày</th><th>Nhân viên</th><th>Team</th><th>Giờ làm</th><th>Tóm tắt</th><th>Trạng thái</th><th>Người duyệt</th><th>Thao tác</th>
            </tr></thead>
            <tbody id="admin-reports-tbody">
              <tr><td colspan="8" style="text-align:center;padding:28px;color:var(--text-secondary)"><i class="fa-solid fa-spinner fa-spin"></i> Đang tải...</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;

  document.getElementById('hamburger-btn')?.addEventListener('click', () => document.getElementById('sidebar').classList.toggle('open'));
  document.getElementById('btn-search-reports').addEventListener('click', loadAdminReports);
  document.getElementById('btn-export-excel').addEventListener('click', exportReportsExcel);

  // Init date range (last 7 days)
  const from = new Date(); from.setDate(from.getDate() - 7);
  document.getElementById('rf-from').value = from.toISOString().split('T')[0];

  // Load teams
  try {
    const teams = await api.get('/teams');
    const sel = document.getElementById('rf-team');
    teams.forEach(t => { const o = document.createElement('option'); o.value = t.id; o.textContent = t.name; sel.appendChild(o); });
  } catch {}

  await loadAdminReports();
}

async function loadAdminReports() {
  const from = document.getElementById('rf-from')?.value;
  const to = document.getElementById('rf-to')?.value;
  const status = document.getElementById('rf-status')?.value;
  const teamId = document.getElementById('rf-team')?.value;
  const tbody = document.getElementById('admin-reports-tbody');
  tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;padding:24px;color:var(--text-secondary)"><i class="fa-solid fa-spinner fa-spin"></i></td></tr>`;

  try {
    let url = '/reports?';
    if (from) url += `date_from=${from}&`;
    if (to) url += `date_to=${to}&`;
    if (status) url += `status=${status}&`;
    if (teamId) url += `team_id=${teamId}&`;
    const reports = await api.get(url.slice(0,-1));

    if (!reports.length) {
      tbody.innerHTML = `<tr><td colspan="8"><div class="empty-state" style="padding:36px"><div class="empty-icon">📭</div><p>Không có báo cáo nào</p></div></td></tr>`;
      return;
    }

    tbody.innerHTML = reports.map(r => `
      <tr>
        <td style="white-space:nowrap;font-weight:600">${r.report_date}</td>
        <td>
          <div class="flex items-center gap-2">
            <div class="user-row-avatar" style="width:28px;height:28px;font-size:0.7rem">${getInitials(r.full_name)}</div>
            <span>${escHtml(r.full_name)}</span>
          </div>
        </td>
        <td>${escHtml(r.team_name || '–')}</td>
        <td>${r.work_hours}h</td>
        <td style="max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--text-secondary)">${escHtml(r.summary || '–')}</td>
        <td><span class="badge status-${r.review_status}">${statusName(r.review_status)}</span></td>
        <td style="font-size:0.8rem;color:var(--text-secondary)">${escHtml(r.reviewer_name || '–')}</td>
        <td>
          <div class="flex gap-1">
            ${r.review_status === 'pending' ? `
              <button class="btn btn-success btn-sm" title="Duyệt" onclick="quickReview(${r.id},'approved')"><i class="fa-solid fa-check"></i></button>
              <button class="btn btn-danger btn-sm" title="Từ chối" onclick="quickReview(${r.id},'rejected')"><i class="fa-solid fa-xmark"></i></button>
            ` : ''}
            <button class="btn btn-ghost btn-sm" onclick="viewAdminReport(${r.id})"><i class="fa-solid fa-eye"></i></button>
          </div>
        </td>
      </tr>
    `).join('');
  } catch (e) { toast.error('Lỗi', e.message); }
}

async function exportReportsExcel() {
  const from = document.getElementById('rf-from')?.value;
  const to = document.getElementById('rf-to')?.value;
  const teamId = document.getElementById('rf-team')?.value;
  let url = '/reports/export/excel?';
  if (from) url += `date_from=${from}&`;
  if (to) url += `date_to=${to}&`;
  if (teamId) url += `team_id=${teamId}&`;
  try {
    await api.download(url.slice(0,-1), `bao-cao-${today()}.xlsx`);
    toast.success('Đã xuất Excel!');
  } catch (e) { toast.error('Lỗi xuất file', e.message); }
}

// =====================================================
// Daily Report Submit Page
// =====================================================

async function renderReport() {
  const container = document.getElementById('page-container');
  container.innerHTML = `
    <div class="page-header">
      <button class="hamburger" id="hamburger-btn"><span></span><span></span><span></span></button>
      <h2 style="font-size:1rem">Nộp báo cáo ngày</h2>
      <div style="margin-left:auto;display:flex;gap:8px">
        <input type="date" class="form-control" id="report-date-picker" value="${today()}" style="width:auto;font-size:0.8rem;padding:6px 12px">
      </div>
    </div>
    <div class="page-body fade-in">
      <div class="report-form-card card">
        <div class="card-header">
          <div>
            <h3>📝 Báo cáo công việc</h3>
            <p class="text-sm text-muted mt-1">Báo cáo công việc ngày <span id="report-date-label">${new Date().toLocaleDateString('vi-VN')}</span></p>
          </div>
          <div id="report-status-badge"></div>
        </div>

        <div id="existing-report-notice" class="hidden" style="background:rgba(99,102,241,0.1);border:1px solid rgba(99,102,241,0.2);border-radius:8px;padding:12px;margin-bottom:16px;font-size:0.875rem;color:#a5b4fc">
          <i class="fa-solid fa-info-circle"></i> Bạn đã nộp báo cáo cho ngày này. Nộp lại sẽ cập nhật báo cáo cũ.
        </div>

        <!-- Auto-fill from tasks -->
        <div style="margin-bottom:16px">
          <button class="btn btn-ghost btn-sm" id="btn-autofill"><i class="fa-solid fa-magic"></i> Tự động điền từ task</button>
        </div>

        <!-- Form -->
        <div class="report-section">
          <div class="report-section-title"><i class="fa-solid fa-pen"></i> Tóm tắt công việc</div>
          <textarea class="form-control" id="r-summary" placeholder="Tóm tắt ngắn gọn về công việc hôm nay..." rows="3"></textarea>
        </div>

        <div class="report-section">
          <div class="report-section-title"><i class="fa-solid fa-circle-check" style="color:#10b981"></i> Công việc đã hoàn thành</div>
          <textarea class="form-control" id="r-done" placeholder="- Task A&#10;- Task B&#10;..." rows="4"></textarea>
        </div>

        <div class="report-section">
          <div class="report-section-title"><i class="fa-solid fa-spinner" style="color:#f59e0b"></i> Công việc đang thực hiện</div>
          <textarea class="form-control" id="r-inprogress" placeholder="- Task C (50%)&#10;- Task D&#10;..." rows="3"></textarea>
        </div>

        <div class="report-section">
          <div class="report-section-title"><i class="fa-solid fa-triangle-exclamation" style="color:#ef4444"></i> Vấn đề / Blockers</div>
          <textarea class="form-control" id="r-blockers" placeholder="Có vấn đề gì cần hỗ trợ không?&#10;Nếu không có: Không có" rows="2"></textarea>
        </div>

        <div class="report-section">
          <div class="report-section-title"><i class="fa-solid fa-arrow-right" style="color:#6366f1"></i> Kế hoạch ngày mai</div>
          <textarea class="form-control" id="r-tomorrow" placeholder="- Sẽ làm gì ngày mai?&#10;..." rows="3"></textarea>
        </div>

        <div class="report-section">
          <div class="report-section-title"><i class="fa-regular fa-clock"></i> Số giờ làm việc</div>
          <div class="work-hours-input">
            <input type="range" id="r-hours" min="1" max="16" step="0.5" value="8">
            <span id="r-hours-label" style="font-weight:700;font-size:1.1rem;min-width:40px">8h</span>
          </div>
        </div>

        <div style="display:flex;gap:10px;margin-top:8px">
          <button class="btn btn-secondary" id="btn-save-draft"><i class="fa-regular fa-floppy-disk"></i> Lưu nháp</button>
          <button class="btn btn-primary" id="btn-submit-report-form" style="flex:1"><i class="fa-solid fa-paper-plane"></i> Nộp báo cáo</button>
        </div>
      </div>
    </div>
  `;

  document.getElementById('hamburger-btn')?.addEventListener('click', () => document.getElementById('sidebar').classList.toggle('open'));

  // Hours slider
  const hoursSlider = document.getElementById('r-hours');
  const hoursLabel = document.getElementById('r-hours-label');
  hoursSlider.addEventListener('input', () => { hoursLabel.textContent = hoursSlider.value + 'h'; });

  // Date picker
  document.getElementById('report-date-picker').addEventListener('change', async (e) => {
    document.getElementById('report-date-label').textContent = new Date(e.target.value).toLocaleDateString('vi-VN');
    await loadExistingReport(e.target.value);
  });

  // Auto-fill
  document.getElementById('btn-autofill').addEventListener('click', autoFillFromTasks);

  // Submit
  document.getElementById('btn-submit-report-form').addEventListener('click', () => submitReport(false));
  document.getElementById('btn-save-draft').addEventListener('click', () => submitReport(false));

  await loadExistingReport(today());
}

async function loadExistingReport(date) {
  try {
    const report = await api.get('/reports/my-today');
    const notice = document.getElementById('existing-report-notice');
    const badge = document.getElementById('report-status-badge');

    if (report && report.report_date === date) {
      notice.classList.remove('hidden');
      badge.innerHTML = `<span class="badge status-${report.review_status}">${statusName(report.review_status)}</span>`;
      document.getElementById('r-summary').value = report.summary || '';
      document.getElementById('r-done').value = report.tasks_done || '';
      document.getElementById('r-inprogress').value = report.tasks_in_progress || '';
      document.getElementById('r-blockers').value = report.blockers || '';
      document.getElementById('r-tomorrow').value = report.plan_tomorrow || '';
      document.getElementById('r-hours').value = report.work_hours || 8;
      document.getElementById('r-hours-label').textContent = (report.work_hours || 8) + 'h';
    } else {
      notice.classList.add('hidden');
      badge.innerHTML = '';
    }
  } catch {}
}

async function autoFillFromTasks() {
  try {
    const date = document.getElementById('report-date-picker').value || today();
    const tasks = await api.get('/tasks?date=' + date);
    const done   = tasks.filter(t => t.status === 'done');
    const inProg = tasks.filter(t => t.status === 'in_progress');

    const fmtTask = t => {
      let line = `✅ ${t.title}`;
      if (t.start_time && t.end_time) line += ` (${t.start_time}–${t.end_time}`;
      else if (t.start_time)          line += ` (bắt đầu ${t.start_time}`;
      else                             return line;
      if (t.actual_minutes > 0)        line += ` · ${fmtMins(t.actual_minutes)}`;
      return line + ')';
    };

    if (done.length)   document.getElementById('r-done').value     = done.map(fmtTask).join('\n');
    if (inProg.length) document.getElementById('r-inprogress').value = inProg.map(t => `⚡ ${t.title}`).join('\n');

    // Total time worked
    const totalMins = tasks.reduce((s, t) => s + (t.actual_minutes || 0), 0);
    if (totalMins > 0) {
      const h = totalMins / 60;
      document.getElementById('r-hours').value = Math.min(16, Math.round(h * 2) / 2);
      document.getElementById('r-hours-label').textContent = document.getElementById('r-hours').value + 'h';
    }

    if (done.length || inProg.length) toast.success('Đã tự động điền từ task!');
    else toast.info('Không có task', 'Không tìm thấy task nào trong ngày này');
  } catch (e) { toast.error('Lỗi', e.message); }
}

async function submitReport(isDraft) {
  const date = document.getElementById('report-date-picker').value || today();
  const body = {
    report_date: date,
    summary: document.getElementById('r-summary').value.trim(),
    tasks_done: document.getElementById('r-done').value.trim(),
    tasks_in_progress: document.getElementById('r-inprogress').value.trim(),
    blockers: document.getElementById('r-blockers').value.trim(),
    plan_tomorrow: document.getElementById('r-tomorrow').value.trim(),
    work_hours: parseFloat(document.getElementById('r-hours').value),
  };

  if (!body.summary && !body.tasks_done) {
    toast.warning('Thiếu thông tin', 'Vui lòng điền ít nhất tóm tắt hoặc công việc hoàn thành');
    return;
  }

  const btn = document.getElementById('btn-submit-report-form');
  btn.disabled = true;
  try {
    await api.post('/reports', body);
    toast.success('Nộp báo cáo thành công!', 'Báo cáo đã được gửi đến quản lý');
    await loadExistingReport(date);
  } catch (e) { toast.error('Lỗi', e.message); }
  finally { btn.disabled = false; }
}

// =====================================================
// My Reports History Page
// =====================================================

async function renderMyReports() {
  const container = document.getElementById('page-container');
  container.innerHTML = `
    <div class="page-header">
      <button class="hamburger" id="hamburger-btn"><span></span><span></span><span></span></button>
      <h2 style="font-size:1rem">Lịch sử báo cáo</h2>
    </div>
    <div class="page-body fade-in">
      <div class="filter-bar mb-4">
        <div class="form-group" style="margin:0">
          <input type="month" class="form-control" id="report-month-filter" value="${today().slice(0,7)}" style="width:auto">
        </div>
        <select class="form-control" id="report-status-filter" style="width:auto">
          <option value="">Tất cả trạng thái</option>
          <option value="pending">Chờ duyệt</option>
          <option value="approved">Đã duyệt</option>
          <option value="rejected">Từ chối</option>
        </select>
      </div>
      <div class="card">
        <div class="table-wrapper">
          <table class="table">
            <thead><tr>
              <th>Ngày</th><th>Tóm tắt</th><th>Giờ làm</th><th>Trạng thái</th><th>Ghi chú duyệt</th><th>Thao tác</th>
            </tr></thead>
            <tbody id="my-reports-body"><tr><td colspan="6" style="text-align:center;padding:32px;color:var(--text-secondary)"><i class="fa-solid fa-spinner fa-spin"></i> Đang tải...</td></tr></tbody>
          </table>
        </div>
      </div>
    </div>
  `;
  document.getElementById('hamburger-btn')?.addEventListener('click', () => document.getElementById('sidebar').classList.toggle('open'));
  document.getElementById('report-month-filter').addEventListener('change', loadMyReports);
  document.getElementById('report-status-filter').addEventListener('change', loadMyReports);
  await loadMyReports();
}

async function loadMyReports() {
  const month = document.getElementById('report-month-filter')?.value;
  const status = document.getElementById('report-status-filter')?.value;
  const tbody = document.getElementById('my-reports-body');
  try {
    let url = '/reports?';
    if (month) { url += `date_from=${month}-01&date_to=${month}-31&`; }
    if (status) url += `status=${status}&`;
    const reports = await api.get(url.slice(0,-1));
    if (!reports.length) {
      tbody.innerHTML = `<tr><td colspan="6"><div class="empty-state"><div class="empty-icon">📭</div><p>Không có báo cáo nào</p></div></td></tr>`;
      return;
    }
    tbody.innerHTML = reports.map(r => `
      <tr>
        <td style="white-space:nowrap;font-weight:600">${r.report_date}</td>
        <td style="max-width:300px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escHtml(r.summary || '–')}</td>
        <td>${r.work_hours}h</td>
        <td><span class="badge status-${r.review_status}">${statusName(r.review_status)}</span></td>
        <td style="color:var(--text-secondary);font-size:0.8rem">${escHtml(r.review_note || '–')}</td>
        <td><button class="btn btn-ghost btn-sm" onclick="viewReportDetail(${r.id})"><i class="fa-solid fa-eye"></i> Xem</button></td>
      </tr>
    `).join('');
  } catch (e) { toast.error('Lỗi', e.message); }
}

async function viewReportDetail(id) {
  try {
    const r = await api.get('/reports/' + id);
    modal.open({
      title: `📋 Báo cáo ngày ${r.report_date}`,
      size: 'lg',
      body: `
        <div class="flex items-center gap-2 mb-3">
          <span class="badge status-${r.review_status}">${statusName(r.review_status)}</span>
          <span style="font-size:0.8rem;color:var(--text-secondary)">Nộp lúc: ${formatDateTime(r.submitted_at)}</span>
        </div>
        <div class="report-detail">
          ${block('fa-pen', 'Tóm tắt', r.summary)}
          ${block('fa-circle-check text-success', 'Đã hoàn thành', r.tasks_done)}
          ${block('fa-spinner', 'Đang thực hiện', r.tasks_in_progress)}
          ${block('fa-triangle-exclamation', 'Blockers', r.blockers)}
          ${block('fa-arrow-right', 'Kế hoạch ngày mai', r.plan_tomorrow)}
          ${r.review_note ? block('fa-comment', 'Ghi chú duyệt', r.review_note) : ''}
        </div>
      `
    });
  } catch (e) { toast.error('Lỗi', e.message); }
}

function block(icon, label, content) {
  return `
    <div class="report-section-block">
      <h4><i class="fa-solid ${icon}"></i> ${label}</h4>
      <p>${escHtml(content || 'Không có')}</p>
    </div>
  `;
}
window.viewReportDetail = viewReportDetail;

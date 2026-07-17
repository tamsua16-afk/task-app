// =====================================================
// Admin Import Page – CSV / Excel
// =====================================================

let importPreviewData = null;

async function renderAdminImport() {
  const container = document.getElementById('page-container');
  container.innerHTML = `
    <div class="page-header">
      <button class="hamburger" id="hamburger-btn"><span></span><span></span><span></span></button>
      <h2 style="font-size:1rem">Import dữ liệu</h2>
    </div>
    <div class="page-body fade-in">
      <!-- Steps indicator -->
      <div class="import-steps mb-6">
        <div class="import-step">
          <div class="step-num active" id="step1-num">1</div>
          <div class="step-label active" id="step1-label">Chọn file</div>
        </div>
        <div class="step-connector" id="conn1"></div>
        <div class="import-step">
          <div class="step-num" id="step2-num">2</div>
          <div class="step-label" id="step2-label">Xem trước</div>
        </div>
        <div class="step-connector" id="conn2"></div>
        <div class="import-step">
          <div class="step-num" id="step3-num">3</div>
          <div class="step-label" id="step3-label">Hoàn thành</div>
        </div>
      </div>

      <!-- Step 1: Upload -->
      <div id="step1-content">
        <div class="card mb-4">
          <h3 class="mb-4">📁 Upload file CSV hoặc Excel</h3>
          <div class="upload-zone" id="upload-zone">
            <input type="file" id="import-file" accept=".csv,.xlsx,.xls">
            <div class="upload-icon">📂</div>
            <h3>Kéo thả file vào đây</h3>
            <p>Hoặc click để chọn file · CSV, XLSX (tối đa 5MB)</p>
          </div>
        </div>

        <div class="card">
          <h3 class="mb-3">📋 Format file mẫu</h3>
          <p style="color:var(--text-secondary);font-size:0.875rem;margin-bottom:12px">File cần có các cột sau:</p>
          <div class="table-wrapper">
            <table class="table">
              <thead><tr><th>Cột</th><th>Bắt buộc</th><th>Giá trị</th><th>Ví dụ</th></tr></thead>
              <tbody>
                <tr><td><code style="background:var(--bg-input);padding:2px 6px;border-radius:4px">username</code></td><td>✅</td><td>Duy nhất, không dấu</td><td>john.doe</td></tr>
                <tr><td><code style="background:var(--bg-input);padding:2px 6px;border-radius:4px">full_name</code></td><td>✅</td><td>Họ tên đầy đủ</td><td>Nguyễn Văn A</td></tr>
                <tr><td><code style="background:var(--bg-input);padding:2px 6px;border-radius:4px">email</code></td><td>❌</td><td>Email</td><td>john@company.com</td></tr>
                <tr><td><code style="background:var(--bg-input);padding:2px 6px;border-radius:4px">role</code></td><td>✅</td><td>super_admin / manager / team_leader / employee</td><td>employee</td></tr>
                <tr><td><code style="background:var(--bg-input);padding:2px 6px;border-radius:4px">team_name</code></td><td>❌</td><td>Tên team (tạo mới nếu chưa có)</td><td>Dev Team</td></tr>
                <tr><td><code style="background:var(--bg-input);padding:2px 6px;border-radius:4px">password</code></td><td>❌</td><td>Mật khẩu (mặc định: Pass@123)</td><td>MyPass@123</td></tr>
              </tbody>
            </table>
          </div>
          <button class="btn btn-ghost btn-sm mt-3" id="btn-download-sample"><i class="fa-solid fa-download"></i> Tải file mẫu CSV</button>
        </div>
      </div>

      <!-- Step 2: Preview -->
      <div id="step2-content" class="hidden">
        <div class="card mb-4">
          <div class="card-header">
            <div>
              <h3>👀 Xem trước dữ liệu</h3>
              <p style="font-size:0.8rem;color:var(--text-secondary);margin-top:4px" id="preview-summary"></p>
            </div>
            <div class="flex gap-2">
              <button class="btn btn-secondary btn-sm" id="btn-back-step1">← Quay lại</button>
              <button class="btn btn-primary" id="btn-execute-import"><i class="fa-solid fa-file-import"></i> Thực hiện import</button>
            </div>
          </div>
          <div id="import-errors" class="hidden" style="background:rgba(239,68,68,0.1);border:1px solid rgba(239,68,68,0.3);border-radius:8px;padding:12px;margin-bottom:16px;font-size:0.85rem;color:#f87171"></div>
          <div class="preview-table-wrapper">
            <table class="table">
              <thead><tr><th>#</th><th>Action</th><th>Username</th><th>Họ tên</th><th>Email</th><th>Vai trò</th><th>Team</th></tr></thead>
              <tbody id="preview-tbody"></tbody>
            </table>
          </div>
        </div>
      </div>

      <!-- Step 3: Done -->
      <div id="step3-content" class="hidden">
        <div class="card" style="text-align:center;padding:48px">
          <div style="font-size:3rem;margin-bottom:16px">🎉</div>
          <h2 class="gradient-text mb-2">Import thành công!</h2>
          <p id="import-result" style="color:var(--text-secondary);margin-bottom:24px"></p>
          <div class="flex gap-2 justify-center">
            <button class="btn btn-primary" onclick="window.router.navigate('admin-users')"><i class="fa-solid fa-users"></i> Xem danh sách user</button>
            <button class="btn btn-secondary" id="btn-import-again">Import thêm</button>
          </div>
        </div>
      </div>
    </div>
  `;

  document.getElementById('hamburger-btn')?.addEventListener('click', () => document.getElementById('sidebar').classList.toggle('open'));

  // Upload zone drag & drop
  const zone = document.getElementById('upload-zone');
  zone.addEventListener('dragover', e => { e.preventDefault(); zone.classList.add('drag-over'); });
  zone.addEventListener('dragleave', () => zone.classList.remove('drag-over'));
  zone.addEventListener('drop', e => {
    e.preventDefault(); zone.classList.remove('drag-over');
    const file = e.dataTransfer.files[0];
    if (file) processImportFile(file);
  });
  document.getElementById('import-file').addEventListener('change', e => {
    if (e.target.files[0]) processImportFile(e.target.files[0]);
  });

  document.getElementById('btn-download-sample').addEventListener('click', downloadSampleCSV);
  document.getElementById('btn-back-step1')?.addEventListener('click', () => { goToStep(1); importPreviewData = null; });
  document.getElementById('btn-execute-import')?.addEventListener('click', executeImport);
  document.getElementById('btn-import-again')?.addEventListener('click', () => { goToStep(1); importPreviewData = null; });
}

function goToStep(n) {
  [1, 2, 3].forEach(i => {
    document.getElementById(`step${i}-content`).classList.toggle('hidden', i !== n);
    document.getElementById(`step${i}-num`).classList.toggle('active', i === n);
    document.getElementById(`step${i}-num`).classList.toggle('done', i < n);
    document.getElementById(`step${i}-label`).classList.toggle('active', i === n);
  });
  if (n > 1) document.getElementById('conn1').classList.add('done');
  if (n > 2) document.getElementById('conn2').classList.add('done');
}

async function processImportFile(file) {
  const formData = new FormData();
  formData.append('file', file);
  try {
    const result = await api.upload('/import/preview', formData);
    importPreviewData = result.rows;

    // Show errors
    const errEl = document.getElementById('import-errors');
    if (result.errors.length) {
      errEl.innerHTML = `<strong>⚠️ Cảnh báo:</strong><ul style="margin-top:6px;padding-left:16px">${result.errors.map(e => `<li>${escHtml(e)}</li>`).join('')}</ul>`;
      errEl.classList.remove('hidden');
    } else {
      errEl.classList.add('hidden');
    }

    // Summary
    const creates = result.rows.filter(r => r._action === 'create').length;
    const updates = result.rows.filter(r => r._action === 'update').length;
    document.getElementById('preview-summary').textContent = `Tổng ${result.total} dòng · ${creates} tạo mới · ${updates} cập nhật`;

    // Table
    document.getElementById('preview-tbody').innerHTML = result.rows.map((r, i) => `
      <tr class="import-row-${r._action}">
        <td style="color:var(--text-muted)">${i + 1}</td>
        <td><span class="badge ${r._action === 'create' ? 'badge-success' : 'badge-warning'}">${r._action === 'create' ? '➕ Tạo mới' : '✏️ Cập nhật'}</span></td>
        <td><code style="font-size:0.8rem">${escHtml(r.username)}</code></td>
        <td>${escHtml(r.full_name)}</td>
        <td style="font-size:0.8rem;color:var(--text-secondary)">${escHtml(r.email || '–')}</td>
        <td><span class="badge role-${r.role}">${roleName(r.role)}</span></td>
        <td>
          ${r.team_name ? `<span class="${r._team_found ? 'badge badge-info' : 'badge badge-warning'}">${escHtml(r.team_name)}${!r._team_found ? ' (tạo mới)' : ''}</span>` : '–'}
        </td>
      </tr>
    `).join('');

    goToStep(2);
  } catch (e) { toast.error('Lỗi đọc file', e.message); }
}

async function executeImport() {
  if (!importPreviewData) return;
  const btn = document.getElementById('btn-execute-import');
  btn.disabled = true;
  btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Đang import...';
  try {
    const result = await api.post('/import/execute', { rows: importPreviewData });
    document.getElementById('import-result').textContent =
      `✅ Tạo mới ${result.created} user · ✏️ Cập nhật ${result.updated} user${result.errors.length ? ` · ❌ ${result.errors.length} lỗi` : ''}`;
    goToStep(3);
    toast.success('Import hoàn thành!', `${result.created} tạo mới, ${result.updated} cập nhật`);
  } catch (e) { toast.error('Lỗi import', e.message); btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-file-import"></i> Thực hiện import'; }
}

function downloadSampleCSV() {
  const csv = `username,full_name,email,role,team_name,password
john.doe,Nguyen Van A,john@company.com,employee,Dev Team,Pass@123
jane.smith,Tran Thi B,jane@company.com,team_leader,Dev Team,Pass@123
bob.jones,Le Van C,bob@company.com,manager,Dev Team,Pass@123
alice.wong,Pham Thi D,alice@company.com,employee,QA Team,Pass@123`;

  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'import-mau.csv';
  document.body.appendChild(a); a.click();
  document.body.removeChild(a); URL.revokeObjectURL(url);
  toast.success('Đã tải file mẫu!');
}

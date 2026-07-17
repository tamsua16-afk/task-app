// =====================================================
// Admin Users Management Page
// =====================================================

async function renderAdminUsers() {
  const container = document.getElementById('page-container');
  container.innerHTML = `
    <div class="page-header">
      <button class="hamburger" id="hamburger-btn"><span></span><span></span><span></span></button>
      <h2 style="font-size:1rem">Quản lý User</h2>
      <div style="margin-left:auto;display:flex;gap:8px">
        <button class="btn btn-primary btn-sm" id="btn-add-user"><i class="fa-solid fa-user-plus"></i> Thêm user</button>
      </div>
    </div>
    <div class="page-body fade-in">
      <div class="filter-bar mb-4">
        <div class="search-input-wrapper" style="max-width:280px">
          <i class="fa-solid fa-search search-icon" style="font-size:0.8rem"></i>
          <input type="text" class="form-control" id="user-search" placeholder="Tìm kiếm..." style="padding-left:34px">
        </div>
        <select class="form-control" id="user-role-filter" style="width:auto">
          <option value="">Tất cả vai trò</option>
          <option value="super_admin">Super Admin</option>
          <option value="manager">Manager</option>
          <option value="team_leader">Team Leader</option>
          <option value="employee">Nhân viên</option>
        </select>
        <select class="form-control" id="user-team-filter" style="width:auto">
          <option value="">Tất cả team</option>
        </select>
      </div>

      <div class="card">
        <div class="table-wrapper">
          <table class="table">
            <thead><tr><th>Nhân viên</th><th>Username</th><th>Email</th><th>Vai trò</th><th>Team</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>
            <tbody id="users-tbody"><tr><td colspan="7" style="text-align:center;padding:28px;color:var(--text-secondary)"><i class="fa-solid fa-spinner fa-spin"></i></td></tr></tbody>
          </table>
        </div>
      </div>
    </div>
  `;

  document.getElementById('hamburger-btn')?.addEventListener('click', () => document.getElementById('sidebar').classList.toggle('open'));
  document.getElementById('btn-add-user').addEventListener('click', () => openUserModal());

  // Load teams for filter
  let teams = [];
  try {
    teams = await api.get('/teams');
    const sel = document.getElementById('user-team-filter');
    teams.forEach(t => { const o = document.createElement('option'); o.value = t.id; o.textContent = t.name; sel.appendChild(o); });
  } catch {}

  const loadFiltered = debounce(loadUsers);
  document.getElementById('user-search').addEventListener('input', loadFiltered);
  document.getElementById('user-role-filter').addEventListener('change', loadUsers);
  document.getElementById('user-team-filter').addEventListener('change', loadUsers);

  await loadUsers();
}

async function loadUsers() {
  const tbody = document.getElementById('users-tbody');
  const search = document.getElementById('user-search')?.value.toLowerCase() || '';
  const role = document.getElementById('user-role-filter')?.value || '';
  const teamId = document.getElementById('user-team-filter')?.value || '';

  try {
    let url = '/users?';
    if (role) url += `role=${role}&`;
    if (teamId) url += `team_id=${teamId}&`;
    let users = await api.get(url.slice(0,-1));
    if (search) users = users.filter(u => u.full_name.toLowerCase().includes(search) || u.username.toLowerCase().includes(search) || (u.email||'').toLowerCase().includes(search));

    if (!users.length) {
      tbody.innerHTML = `<tr><td colspan="7"><div class="empty-state" style="padding:36px"><div class="empty-icon">👤</div><p>Không tìm thấy user nào</p></div></td></tr>`;
      return;
    }
    tbody.innerHTML = users.map(u => `
      <tr>
        <td><div class="flex items-center gap-2"><div class="user-row-avatar">${getInitials(u.full_name)}</div><span style="font-weight:600">${escHtml(u.full_name)}</span></div></td>
        <td style="color:var(--text-secondary)">@${u.username}</td>
        <td style="font-size:0.8rem;color:var(--text-secondary)">${u.email || '–'}</td>
        <td><span class="badge role-${u.role}">${roleName(u.role)}</span></td>
        <td>${escHtml(u.team_name || '–')}</td>
        <td><span class="badge ${u.is_active ? 'badge-success' : 'badge-muted'}">${u.is_active ? 'Hoạt động' : 'Đã khóa'}</span></td>
        <td>
          <div class="flex gap-1">
            <button class="btn btn-ghost btn-sm" onclick="openUserModal(${JSON.stringify(u).replace(/"/g,'&quot;')})"><i class="fa-solid fa-pen"></i></button>
            <button class="btn btn-ghost btn-sm" onclick="toggleUserStatus(${u.id},${u.is_active},'${escHtml(u.full_name)}')" style="color:${u.is_active ? 'var(--warning)' : 'var(--success)'}">
              <i class="fa-solid ${u.is_active ? 'fa-ban' : 'fa-check'}"></i>
            </button>
          </div>
        </td>
      </tr>
    `).join('');
  } catch (e) { toast.error('Lỗi', e.message); }
}

async function openUserModal(user = null) {
  let teams = [];
  try { teams = await api.get('/teams'); } catch {}

  const teamOptions = teams.map(t => `<option value="${t.id}" ${user && user.team_id === t.id ? 'selected' : ''}>${escHtml(t.name)}</option>`).join('');
  const roleOptions = ['super_admin', 'manager', 'team_leader', 'employee'].map(r =>
    `<option value="${r}" ${user && user.role === r ? 'selected' : (!user && r === 'employee' ? 'selected' : '')}>${roleName(r)}</option>`
  ).join('');

  modal.open({
    title: user ? `✏️ Sửa user: ${escHtml(user.full_name)}` : '➕ Thêm user mới',
    body: `
      <div class="form-row">
        <div class="form-group"><label class="form-label">Họ tên *</label><input type="text" class="form-control" id="u-fullname" value="${user ? escHtml(user.full_name) : ''}"></div>
        <div class="form-group"><label class="form-label">Username *</label><input type="text" class="form-control" id="u-username" value="${user ? user.username : ''}" ${user ? 'readonly' : ''}></div>
      </div>
      <div class="form-row">
        <div class="form-group"><label class="form-label">Email</label><input type="email" class="form-control" id="u-email" value="${user ? (user.email || '') : ''}"></div>
        <div class="form-group"><label class="form-label">${user ? 'Mật khẩu mới (bỏ trống = không đổi)' : 'Mật khẩu *'}</label><input type="password" class="form-control" id="u-password" placeholder="${user ? '••••••••' : 'Nhập mật khẩu...'}"></div>
      </div>
      <div class="form-row">
        <div class="form-group"><label class="form-label">Vai trò *</label><select class="form-control" id="u-role">${roleOptions}</select></div>
        <div class="form-group"><label class="form-label">Team</label><select class="form-control" id="u-team"><option value="">– Không có –</option>${teamOptions}</select></div>
      </div>
    `,
    footer: `
      <button class="btn btn-secondary" onclick="modal.close()">Hủy</button>
      <button class="btn btn-primary" id="save-user-btn">${user ? 'Lưu thay đổi' : 'Tạo user'}</button>
    `
  });

  document.getElementById('save-user-btn').onclick = async () => {
    const body = {
      full_name: document.getElementById('u-fullname').value.trim(),
      username: document.getElementById('u-username').value.trim(),
      email: document.getElementById('u-email').value.trim() || null,
      role: document.getElementById('u-role').value,
      team_id: document.getElementById('u-team').value || null,
    };
    const pw = document.getElementById('u-password').value;
    if (pw) body.password = pw;

    if (!body.full_name || !body.username) { toast.warning('Thiếu thông tin', 'Họ tên và username là bắt buộc'); return; }
    if (!user && !pw) { toast.warning('Thiếu mật khẩu', 'Vui lòng nhập mật khẩu'); return; }

    try {
      if (user) { await api.put('/users/' + user.id, body); toast.success('Đã cập nhật user'); }
      else { await api.post('/users', body); toast.success('Đã tạo user mới'); }
      modal.close(); loadUsers();
    } catch (e) { toast.error('Lỗi', e.message); }
  };
}

async function toggleUserStatus(id, isActive, name) {
  modal.confirm({
    title: isActive ? 'Khóa tài khoản' : 'Mở khóa tài khoản',
    message: `Bạn có chắc muốn ${isActive ? 'khóa' : 'mở khóa'} tài khoản "${name}"?`,
    confirmText: isActive ? 'Khóa' : 'Mở khóa',
    type: isActive ? 'danger' : 'primary',
    onConfirm: async () => {
      try {
        await api.put('/users/' + id, { is_active: isActive ? 0 : 1 });
        toast.success(isActive ? 'Đã khóa tài khoản' : 'Đã mở khóa tài khoản');
        loadUsers();
      } catch (e) { toast.error('Lỗi', e.message); }
    }
  });
}
window.openUserModal = openUserModal;
window.toggleUserStatus = toggleUserStatus;

// =====================================================
// Admin Teams Management Page
// =====================================================

async function renderAdminTeams() {
  const container = document.getElementById('page-container');
  container.innerHTML = `
    <div class="page-header">
      <button class="hamburger" id="hamburger-btn"><span></span><span></span><span></span></button>
      <h2 style="font-size:1rem">Quản lý Team</h2>
      <div style="margin-left:auto">
        <button class="btn btn-primary btn-sm" id="btn-add-team"><i class="fa-solid fa-plus"></i> Thêm team</button>
      </div>
    </div>
    <div class="page-body fade-in">
      <div class="team-overview-grid" id="teams-grid">
        <div style="grid-column:1/-1;text-align:center;padding:40px;color:var(--text-secondary)"><i class="fa-solid fa-spinner fa-spin"></i></div>
      </div>
    </div>
  `;

  document.getElementById('hamburger-btn')?.addEventListener('click', () => document.getElementById('sidebar').classList.toggle('open'));
  document.getElementById('btn-add-team').addEventListener('click', () => openTeamModal());
  await loadTeams();
}

async function loadTeams() {
  try {
    const teams = await api.get('/teams');
    const grid = document.getElementById('teams-grid');
    if (!teams.length) {
      grid.innerHTML = `<div style="grid-column:1/-1"><div class="empty-state"><div class="empty-icon">🏢</div><h3>Chưa có team nào</h3><button class="btn btn-primary mt-4" onclick="openTeamModal()">Tạo team đầu tiên</button></div></div>`;
      return;
    }
    grid.innerHTML = teams.map(t => `
      <div class="team-card">
        <div class="flex justify-between items-start">
          <div>
            <div class="team-name">${escHtml(t.name)}</div>
            <div class="team-meta">${escHtml(t.description || 'Không có mô tả')}</div>
          </div>
          <div class="flex gap-1">
            <button class="btn btn-ghost btn-icon btn-sm" onclick="openTeamModal(${JSON.stringify(t).replace(/"/g,'&quot;')})" title="Sửa"><i class="fa-solid fa-pen"></i></button>
            <button class="btn btn-ghost btn-icon btn-sm" onclick="deleteTeam(${t.id},'${escHtml(t.name)}')" title="Xóa" style="color:var(--danger)"><i class="fa-solid fa-trash"></i></button>
          </div>
        </div>
        <div class="divider"></div>
        <div class="team-stat"><span class="team-stat-label">Tổng thành viên</span><span class="team-stat-value">${t.member_count}</span></div>
        <button class="btn btn-ghost btn-sm w-full mt-3" onclick="viewTeamMembers(${t.id})"><i class="fa-solid fa-users"></i> Xem thành viên</button>
      </div>
    `).join('');
  } catch (e) { toast.error('Lỗi', e.message); }
}

function openTeamModal(team = null) {
  modal.open({
    title: team ? '✏️ Sửa team' : '➕ Thêm team mới',
    body: `
      <div class="form-group">
        <label class="form-label">Tên team <span style="color:var(--danger)">*</span></label>
        <input type="text" class="form-control" id="team-name" value="${team ? escHtml(team.name) : ''}" placeholder="VD: Dev Team...">
      </div>
      <div class="form-group">
        <label class="form-label">Mô tả</label>
        <textarea class="form-control" id="team-desc" placeholder="Mô tả về team...">${team ? escHtml(team.description || '') : ''}</textarea>
      </div>
    `,
    footer: `
      <button class="btn btn-secondary" onclick="modal.close()">Hủy</button>
      <button class="btn btn-primary" id="save-team-btn">${team ? 'Lưu thay đổi' : 'Tạo team'}</button>
    `
  });
  document.getElementById('save-team-btn').onclick = async () => {
    const name = document.getElementById('team-name').value.trim();
    if (!name) { toast.warning('Thiếu thông tin', 'Tên team không được để trống'); return; }
    try {
      if (team) { await api.put('/teams/' + team.id, { name, description: document.getElementById('team-desc').value.trim() }); toast.success('Đã cập nhật team'); }
      else { await api.post('/teams', { name, description: document.getElementById('team-desc').value.trim() }); toast.success('Đã tạo team mới'); }
      modal.close(); loadTeams();
    } catch (e) { toast.error('Lỗi', e.message); }
  };
  document.getElementById('team-name').focus();
}

async function deleteTeam(id, name) {
  modal.confirm({
    title: 'Xóa team', message: `Bạn có chắc muốn xóa team "${name}"? Các thành viên sẽ không còn thuộc team này.`,
    confirmText: 'Xóa team', type: 'danger',
    onConfirm: async () => {
      try { await api.delete('/teams/' + id); toast.success('Đã xóa team'); loadTeams(); }
      catch (e) { toast.error('Lỗi', e.message); }
    }
  });
}

async function viewTeamMembers(id) {
  try {
    const team = await api.get('/teams/' + id);
    modal.open({
      title: `👥 Team: ${escHtml(team.name)}`,
      size: 'lg',
      body: `
        <p style="color:var(--text-secondary);margin-bottom:16px">${escHtml(team.description || '')}</p>
        ${team.members.length === 0 ? '<div class="empty-state" style="padding:28px"><div class="empty-icon">👤</div><p>Chưa có thành viên nào</p></div>' :
        `<div class="table-wrapper">
          <table class="table">
            <thead><tr><th>Nhân viên</th><th>Username</th><th>Email</th><th>Vai trò</th></tr></thead>
            <tbody>${team.members.map(u => `
              <tr>
                <td><div class="flex items-center gap-2"><div class="user-row-avatar" style="width:28px;height:28px;font-size:0.7rem">${getInitials(u.full_name)}</div>${escHtml(u.full_name)}</div></td>
                <td style="color:var(--text-secondary)">@${u.username}</td>
                <td style="color:var(--text-secondary);font-size:0.8rem">${u.email || '–'}</td>
                <td><span class="badge role-${u.role}">${roleName(u.role)}</span></td>
              </tr>
            `).join('')}</tbody>
          </table>
        </div>`}
      `
    });
  } catch (e) { toast.error('Lỗi', e.message); }
}
window.openTeamModal = openTeamModal;
window.deleteTeam = deleteTeam;
window.viewTeamMembers = viewTeamMembers;

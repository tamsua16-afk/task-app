// =====================================================
// Sidebar Component
// =====================================================

function renderSidebar(user) {
  const sidebar = document.getElementById('sidebar');
  const isAdmin = ['super_admin', 'manager', 'team_leader'].includes(user.role);

  const employeeNav = `
    <span class="nav-section-title">Công việc</span>
    <button class="nav-item" data-route="dashboard"><i class="fa-solid fa-house nav-icon"></i> Dashboard</button>
    <button class="nav-item" data-route="tasks"><i class="fa-solid fa-list-check nav-icon"></i> Quản lý Task</button>
    <button class="nav-item" data-route="report"><i class="fa-solid fa-file-alt nav-icon"></i> Báo cáo ngày</button>
    <button class="nav-item" data-route="my-reports"><i class="fa-solid fa-history nav-icon"></i> Lịch sử báo cáo</button>
  `;

  const adminNav = isAdmin ? `
    <span class="nav-section-title">Quản trị</span>
    <button class="nav-item" data-route="admin-dashboard"><i class="fa-solid fa-chart-line nav-icon"></i> Admin Dashboard</button>
    <button class="nav-item" data-route="admin-reports"><i class="fa-solid fa-clipboard-list nav-icon"></i> Duyệt báo cáo <span class="nav-badge" id="pending-badge" style="display:none">0</span></button>
    ${user.role === 'super_admin' || user.role === 'manager' ? `
      <button class="nav-item" data-route="admin-teams"><i class="fa-solid fa-users nav-icon"></i> Quản lý Team</button>
      <button class="nav-item" data-route="admin-users"><i class="fa-solid fa-user-gear nav-icon"></i> Quản lý User</button>
    ` : ''}
    ${user.role === 'super_admin' ? `
      <button class="nav-item" data-route="admin-import"><i class="fa-solid fa-file-import nav-icon"></i> Import dữ liệu</button>
    ` : ''}
  ` : '';

  sidebar.innerHTML = `
    <div class="sidebar-logo">
      <div class="logo-icon">📋</div>
      <div class="logo-text">Daily Task<br><span>Track</span></div>
    </div>

    <div class="sidebar-user flex items-center gap-2">
      <div class="user-avatar">${getInitials(user.full_name)}</div>
      <div style="overflow:hidden">
        <div class="user-name">${escHtml(user.full_name)}</div>
        <div class="user-role">${roleName(user.role)} ${user.team_name ? '· ' + escHtml(user.team_name) : ''}</div>
      </div>
    </div>

    <nav class="sidebar-nav">
      ${employeeNav}
      ${adminNav}
    </nav>

    <div class="sidebar-footer">
      <button class="nav-item w-full" id="logout-btn">
        <i class="fa-solid fa-right-from-bracket nav-icon"></i> Đăng xuất
      </button>
    </div>
  `;

  // Nav item click
  sidebar.querySelectorAll('.nav-item[data-route]').forEach(btn => {
    btn.addEventListener('click', () => window.router.navigate(btn.dataset.route));
  });

  // Logout
  document.getElementById('logout-btn').addEventListener('click', () => {
    modal.confirm({
      title: 'Đăng xuất',
      message: 'Bạn có chắc muốn đăng xuất không?',
      confirmText: 'Đăng xuất',
      type: 'danger',
      onConfirm: () => {
        api.clearToken();
        window.router.navigate('login');
      }
    });
  });

  // Load pending badge
  if (isAdmin) loadPendingCount();
}

async function loadPendingCount() {
  try {
    const stats = await api.get('/reports/stats?date=' + today());
    const badge = document.getElementById('pending-badge');
    if (badge && stats.pending > 0) {
      badge.textContent = stats.pending;
      badge.style.display = 'inline';
    }
  } catch {}
}

function setActiveNavItem(route) {
  document.querySelectorAll('.nav-item[data-route]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.route === route);
  });
}

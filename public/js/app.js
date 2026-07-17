// =====================================================
// App Router – Daily Task Track
// =====================================================

window.currentUser = null;

const routes = {
  // Public
  'login': { render: renderLogin, auth: false },
  // Employee
  'dashboard': { render: renderDashboard, auth: true, roles: ['employee', 'manager', 'team_leader', 'super_admin'] },
  'tasks': { render: renderTasks, auth: true },
  'report': { render: renderReport, auth: true },
  'my-reports': { render: renderMyReports, auth: true },
  // Admin
  'admin-dashboard': { render: renderAdminDashboard, auth: true, minRole: 'team_leader' },
  'admin-reports': { render: renderAdminReports, auth: true, minRole: 'team_leader' },
  'admin-teams': { render: renderAdminTeams, auth: true, roles: ['super_admin', 'manager'] },
  'admin-users': { render: renderAdminUsers, auth: true, roles: ['super_admin', 'manager'] },
  'admin-import': { render: renderAdminImport, auth: true, roles: ['super_admin'] },
};

const ROLE_LEVELS = { super_admin: 4, manager: 3, team_leader: 2, employee: 1 };

const router = {
  currentRoute: null,

  navigate(route) {
    const token = api.getToken();
    const cfg = routes[route];

    if (!cfg) { this.navigate('dashboard'); return; }

    // Auth check
    if (cfg.auth && !token) { this.navigate('login'); return; }
    if (!cfg.auth && token && route === 'login') {
      const user = this.getUser();
      if (user) {
        this.navigate(['super_admin', 'manager', 'team_leader'].includes(user.role) ? 'admin-dashboard' : 'dashboard');
        return;
      }
    }

    // Role check
    if (cfg.auth && token) {
      const user = this.getUser();
      if (!user) { api.clearToken(); this.navigate('login'); return; }
      window.currentUser = user;

      if (cfg.roles && !cfg.roles.includes(user.role)) {
        toast.warning('Không có quyền', 'Bạn không có quyền truy cập trang này');
        this.navigate('dashboard'); return;
      }
      if (cfg.minRole && (ROLE_LEVELS[user.role] || 0) < (ROLE_LEVELS[cfg.minRole] || 0)) {
        toast.warning('Không có quyền', 'Bạn không có quyền truy cập trang này');
        this.navigate('dashboard'); return;
      }
    }

    this.currentRoute = route;
    this.renderLayout(route, cfg);
    window.history.pushState({}, '', '/' + route);
  },

  renderLayout(route, cfg) {
    const sidebar = document.getElementById('sidebar');
    const mainContent = document.getElementById('main-content');

    if (cfg.auth) {
      const user = this.getUser();
      sidebar.classList.remove('hidden');
      mainContent.style.marginLeft = 'var(--sidebar-width)';
      renderSidebar(user);
      setActiveNavItem(route);
    } else {
      sidebar.classList.add('hidden');
      mainContent.style.marginLeft = '0';
    }

    // Render page
    document.getElementById('page-container').innerHTML = '';
    try { cfg.render(); } catch (e) { console.error('Page render error:', e); }
  },

  getUser() {
    try {
      const stored = localStorage.getItem('dtt_user');
      return stored ? JSON.parse(stored) : null;
    } catch { return null; }
  },

  init() {
    // Handle browser back/forward
    window.addEventListener('popstate', () => {
      const route = location.pathname.replace('/', '') || 'dashboard';
      if (routes[route]) this.navigate(route);
    });

    // Determine initial route
    const token = api.getToken();
    const pathRoute = location.pathname.replace('/', '').replace(/\/$/, '') || '';

    if (!token) {
      this.navigate('login');
    } else {
      const user = this.getUser();
      if (!user) { api.clearToken(); this.navigate('login'); return; }
      window.currentUser = user;

      if (pathRoute && routes[pathRoute]) {
        this.navigate(pathRoute);
      } else {
        this.navigate(['super_admin', 'manager', 'team_leader'].includes(user.role) ? 'admin-dashboard' : 'dashboard');
      }
    }
  }
};

window.router = router;

// Init on DOM ready
document.addEventListener('DOMContentLoaded', () => router.init());

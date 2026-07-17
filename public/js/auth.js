// =====================================================
// Auth Page – Login
// =====================================================

function renderLogin() {
  const sidebar = document.getElementById('sidebar');
  const mainContent = document.getElementById('main-content');
  sidebar.classList.add('hidden');
  mainContent.style.marginLeft = '0';

  document.getElementById('page-container').innerHTML = `
    <div class="login-page">
      <div class="login-bg-orbs">
        <div class="orb orb-1"></div>
        <div class="orb orb-2"></div>
        <div class="orb orb-3"></div>
      </div>
      <div class="login-card">
        <div class="login-logo">
          <div class="login-logo-icon">📋</div>
          <h1 class="gradient-text">Daily Task Track</h1>
          <p>Quản lý công việc hàng ngày</p>
        </div>

        <form class="login-form" id="login-form">
          <div class="form-group">
            <label class="form-label">Tên đăng nhập</label>
            <input type="text" class="form-control" id="username" placeholder="Nhập username..." autocomplete="username" required>
          </div>
          <div class="form-group">
            <label class="form-label">Mật khẩu</label>
            <div class="relative">
              <input type="password" class="form-control" id="password" placeholder="Nhập mật khẩu..." autocomplete="current-password" required>
              <button type="button" id="toggle-pw" style="position:absolute;right:12px;top:50%;transform:translateY(-50%);background:none;border:none;color:var(--text-muted);cursor:pointer;font-size:0.9rem">
                <i class="fa-solid fa-eye"></i>
              </button>
            </div>
          </div>
          <div id="login-error" class="hidden" style="background:rgba(239,68,68,0.1);border:1px solid rgba(239,68,68,0.3);border-radius:8px;padding:10px 14px;font-size:0.85rem;color:#f87171;margin-bottom:12px"></div>
          <button type="submit" class="login-btn" id="login-submit"><span>Đăng nhập</span></button>
        </form>
      </div>
    </div>
  `;

  // Toggle password visibility
  const pwInput = document.getElementById('password');
  document.getElementById('toggle-pw').addEventListener('click', function () {
    const isText = pwInput.type === 'text';
    pwInput.type = isText ? 'password' : 'text';
    this.innerHTML = isText ? '<i class="fa-solid fa-eye"></i>' : '<i class="fa-solid fa-eye-slash"></i>';
  });

  // Login form submit
  document.getElementById('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('login-submit');
    const errEl = document.getElementById('login-error');
    errEl.classList.add('hidden');

    btn.disabled = true;
    btn.innerHTML = '<span><i class="fa-solid fa-spinner fa-spin"></i> Đang đăng nhập...</span>';

    try {
      const data = await api.post('/auth/login', {
        username: document.getElementById('username').value.trim(),
        password: document.getElementById('password').value
      });
      api.setToken(data.token);
      localStorage.setItem('dtt_user', JSON.stringify(data.user));
      toast.success('Đăng nhập thành công!', `Xin chào ${data.user.full_name}`);

      const isAdmin = ['super_admin', 'manager', 'team_leader'].includes(data.user.role);
      window.router.navigate(isAdmin ? 'admin-dashboard' : 'dashboard');
    } catch (err) {
      errEl.textContent = err.message || 'Đăng nhập thất bại';
      errEl.classList.remove('hidden');
      btn.disabled = false;
      btn.innerHTML = '<span>Đăng nhập</span>';
    }
  });
}

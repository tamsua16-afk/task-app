// =====================================================
// API Wrapper – Daily Task Track
// =====================================================

const API_BASE = '/api';

const api = {
  _token: null,

  getToken() { return this._token || localStorage.getItem('dtt_token'); },
  setToken(t) { this._token = t; localStorage.setItem('dtt_token', t); },
  clearToken() { this._token = null; localStorage.removeItem('dtt_token'); localStorage.removeItem('dtt_user'); },

  async request(method, path, body, isFormData = false) {
    const headers = {};
    const token = this.getToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;
    if (!isFormData) headers['Content-Type'] = 'application/json';

    const opts = { method, headers };
    if (body) opts.body = isFormData ? body : JSON.stringify(body);

    let res;
    try {
      res = await fetch(API_BASE + path, opts);
    } catch (e) {
      throw new Error('Network error. Please check your connection.');
    }

    if (res.status === 401) {
      this.clearToken();
      window.router && window.router.navigate('login');
      throw new Error('Session expired. Please login again.');
    }

    const text = await res.text();
    let data;
    try { data = JSON.parse(text); } catch { data = { message: text }; }

    if (!res.ok) throw new Error(data.error || data.message || `HTTP ${res.status}`);
    return data;
  },

  get(path) { return this.request('GET', path); },
  post(path, body) { return this.request('POST', path, body); },
  put(path, body) { return this.request('PUT', path, body); },
  patch(path, body) { return this.request('PATCH', path, body); },
  delete(path) { return this.request('DELETE', path); },
  upload(path, formData) { return this.request('POST', path, formData, true); },

  // Download file
  async download(path, filename) {
    const token = this.getToken();
    const res = await fetch(API_BASE + path, { headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) throw new Error('Download failed');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click();
    document.body.removeChild(a); URL.revokeObjectURL(url);
  }
};

// Helpers
function formatDate(d) {
  if (!d) return '–';
  const date = new Date(d);
  return date.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function formatDateTime(d) {
  if (!d) return '–';
  const date = new Date(d);
  return date.toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function today() { return new Date().toISOString().split('T')[0]; }

function getInitials(name) {
  return name ? name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2) : '?';
}

function roleName(role) {
  const map = { super_admin: 'Super Admin', manager: 'Manager', team_leader: 'Team Leader', employee: 'Nhân viên' };
  return map[role] || role;
}

function statusName(s) {
  const map = { todo: 'Chưa làm', in_progress: 'Đang làm', done: 'Hoàn thành', pending: 'Chờ duyệt', approved: 'Đã duyệt', rejected: 'Từ chối' };
  return map[s] || s;
}

function priorityName(p) {
  const map = { low: 'Thấp', medium: 'Trung bình', high: 'Cao' };
  return map[p] || p;
}

function isOverdue(dateStr) {
  if (!dateStr) return false;
  return new Date(dateStr) < new Date(today());
}

function debounce(fn, ms = 300) {
  let t; return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
}

function escHtml(str) {
  const div = document.createElement('div');
  div.textContent = str || '';
  return div.innerHTML;
}

function fmtMins(mins) {
  if (!mins || mins <= 0) return null;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  return `${m}m`;
}


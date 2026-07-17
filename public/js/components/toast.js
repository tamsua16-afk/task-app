// =====================================================
// Toast Notifications
// =====================================================

const toast = (() => {
  const container = document.getElementById('toast-container');

  function show({ title, message = '', type = 'info', duration = 3500 }) {
    const icons = { success: 'fa-circle-check', error: 'fa-circle-xmark', warning: 'fa-triangle-exclamation', info: 'fa-circle-info' };
    const colors = { success: '#10b981', error: '#ef4444', warning: '#f59e0b', info: '#6366f1' };

    const el = document.createElement('div');
    el.className = 'toast';
    el.style.setProperty('--toast-color', colors[type]);
    el.innerHTML = `
      <i class="fa-solid ${icons[type] || icons.info} toast-icon" style="color:${colors[type]}"></i>
      <div class="toast-content">
        <div class="toast-title">${escHtml(title)}</div>
        ${message ? `<div class="toast-message">${escHtml(message)}</div>` : ''}
      </div>
      <i class="fa-solid fa-xmark toast-close"></i>
    `;

    el.querySelector('.toast-close').onclick = () => remove(el);
    container.appendChild(el);

    setTimeout(() => remove(el), duration);
    return el;
  }

  function remove(el) {
    el.classList.add('removing');
    el.addEventListener('animationend', () => el.remove());
  }

  return {
    success: (title, msg) => show({ title, message: msg, type: 'success' }),
    error: (title, msg) => show({ title, message: msg, type: 'error' }),
    warning: (title, msg) => show({ title, message: msg, type: 'warning' }),
    info: (title, msg) => show({ title, message: msg, type: 'info' }),
  };
})();

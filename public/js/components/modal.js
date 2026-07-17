// =====================================================
// Modal Component
// =====================================================

const modal = (() => {
  let activeModal = null;

  function open({ title, body, footer, size = '', onClose }) {
    close(); // Close existing
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.innerHTML = `
      <div class="modal ${size ? 'modal-' + size : ''}">
        <div class="modal-header">
          <h3>${escHtml(title)}</h3>
          <button class="modal-close" id="modal-close-btn"><i class="fa-solid fa-xmark"></i></button>
        </div>
        <div class="modal-body" id="modal-body-content"></div>
        ${footer ? `<div class="modal-footer" id="modal-footer-content"></div>` : ''}
      </div>
    `;

    if (typeof body === 'string') {
      backdrop.querySelector('#modal-body-content').innerHTML = body;
    } else if (body instanceof Node) {
      backdrop.querySelector('#modal-body-content').appendChild(body);
    }

    if (footer) {
      if (typeof footer === 'string') {
        backdrop.querySelector('#modal-footer-content').innerHTML = footer;
      } else if (footer instanceof Node) {
        backdrop.querySelector('#modal-footer-content').appendChild(footer);
      }
    }

    document.body.appendChild(backdrop);
    activeModal = backdrop;

    backdrop.querySelector('#modal-close-btn').onclick = () => { close(); onClose && onClose(); };
    backdrop.addEventListener('click', e => { if (e.target === backdrop) { close(); onClose && onClose(); } });
    document.addEventListener('keydown', escHandler);

    return backdrop;
  }

  function escHandler(e) {
    if (e.key === 'Escape') close();
  }

  function close() {
    if (activeModal) {
      activeModal.remove();
      activeModal = null;
      document.removeEventListener('keydown', escHandler);
    }
  }

  function confirm({ title, message, confirmText = 'Xác nhận', cancelText = 'Hủy', type = 'danger', onConfirm }) {
    const colors = { danger: 'btn-danger', warning: 'btn-warning', primary: 'btn-primary' };
    open({
      title,
      body: `<p style="color:var(--text-secondary);font-size:0.9rem;line-height:1.6">${escHtml(message)}</p>`,
      footer: `
        <button class="btn btn-secondary" id="modal-cancel">${escHtml(cancelText)}</button>
        <button class="btn ${colors[type] || 'btn-danger'}" id="modal-confirm">${escHtml(confirmText)}</button>
      `
    });
    document.getElementById('modal-cancel').onclick = close;
    document.getElementById('modal-confirm').onclick = () => { close(); onConfirm && onConfirm(); };
  }

  return { open, close, confirm };
})();

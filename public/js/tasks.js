// =====================================================
// Task Management Page – Kanban Board
// + Template Picker + Time Tracking
// =====================================================

let allTasks = [];
let allTemplates = [];
let taskFilter = { date: today(), status: '', priority: '', search: '' };

// ── Main page render ──────────────────────────────────────────────────────────
async function renderTasks() {
  const container = document.getElementById('page-container');
  container.innerHTML = `
    <div class="page-header">
      <button class="hamburger" id="hamburger-btn"><span></span><span></span><span></span></button>
      <h2 style="font-size:1rem">Quản lý Task</h2>
      <div style="margin-left:auto;display:flex;gap:8px;align-items:center">
        <input type="date" class="form-control" id="task-date-filter" value="${today()}" style="width:auto;padding:6px 12px;font-size:0.8rem">
        <button class="btn btn-ghost btn-sm" id="btn-manage-templates" title="Quản lý mẫu công việc"><i class="fa-solid fa-layer-group"></i> Mẫu</button>
        <button class="btn btn-primary btn-sm" id="btn-add-task-main"><i class="fa-solid fa-plus"></i> Thêm task</button>
      </div>
    </div>
    <div class="page-body fade-in">
      <!-- Filter bar -->
      <div class="filter-bar mb-4">
        <div class="search-input-wrapper" style="max-width:280px">
          <i class="fa-solid fa-search search-icon" style="font-size:0.8rem"></i>
          <input type="text" class="form-control" id="task-search" placeholder="Tìm kiếm task..." style="padding-left:34px">
        </div>
        <select class="form-control" id="filter-priority" style="width:auto">
          <option value="">Tất cả ưu tiên</option>
          <option value="high">🔴 Cao</option>
          <option value="medium">🟡 Trung bình</option>
          <option value="low">🟢 Thấp</option>
        </select>
        <button class="btn btn-ghost btn-sm" id="btn-today-filter">Hôm nay</button>
      </div>

      <!-- Kanban board -->
      <div class="kanban-board" id="kanban-board">
        ${renderKanbanColumn('todo',        '📋 Chưa làm',     '#6366f1')}
        ${renderKanbanColumn('in_progress', '⚡ Đang làm',     '#f59e0b')}
        ${renderKanbanColumn('done',        '✅ Hoàn thành',   '#10b981')}
      </div>
    </div>
  `;

  document.getElementById('hamburger-btn')?.addEventListener('click', () => document.getElementById('sidebar').classList.toggle('open'));
  document.getElementById('btn-add-task-main').addEventListener('click', () => openTaskModal());
  document.getElementById('btn-manage-templates').addEventListener('click', () => openTemplateManager());
  document.getElementById('btn-today-filter').addEventListener('click', () => {
    document.getElementById('task-date-filter').value = today();
    taskFilter.date = today();
    loadAndRenderTasks();
  });
  document.getElementById('task-date-filter').addEventListener('change', e => {
    taskFilter.date = e.target.value;
    loadAndRenderTasks();
  });
  document.getElementById('task-search').addEventListener('input', debounce(e => {
    taskFilter.search = e.target.value.toLowerCase();
    renderKanbanCards();
  }));
  document.getElementById('filter-priority').addEventListener('change', e => {
    taskFilter.priority = e.target.value;
    renderKanbanCards();
  });

  // Pre-load templates
  try { allTemplates = await api.get('/templates'); } catch {}
  await loadAndRenderTasks();
}

function renderKanbanColumn(status, title, color) {
  return `
    <div class="kanban-column">
      <div class="kanban-column-header">
        <div class="kanban-column-title" style="color:${color}">
          <span style="width:8px;height:8px;border-radius:50%;background:${color};display:inline-block"></span>
          ${title}
        </div>
        <span class="kanban-count" id="count-${status}">0</span>
      </div>
      <div class="kanban-cards" id="col-${status}" data-status="${status}"></div>
    </div>
  `;
}

async function loadAndRenderTasks() {
  try {
    let url = '/tasks?';
    if (taskFilter.date) url += `date=${taskFilter.date}&`;
    allTasks = await api.get(url.slice(0, -1));
    renderKanbanCards();
  } catch (e) { toast.error('Lỗi', e.message); }
}

function renderKanbanCards() {
  const statuses = ['todo', 'in_progress', 'done'];
  let filtered = allTasks;
  if (taskFilter.search) filtered = filtered.filter(t =>
    t.title.toLowerCase().includes(taskFilter.search) ||
    (t.description || '').toLowerCase().includes(taskFilter.search));
  if (taskFilter.priority) filtered = filtered.filter(t => t.priority === taskFilter.priority);

  // Summary stats for the day
  const totalMins = filtered.filter(t => t.actual_minutes > 0).reduce((s, t) => s + (t.actual_minutes || 0), 0);
  const timeSummary = totalMins > 0 ? `<span style="font-size:0.75rem;color:var(--text-secondary);margin-left:auto">⏱ Tổng: ${fmtMins(totalMins)}</span>` : '';

  for (const status of statuses) {
    const cards = filtered.filter(t => t.status === status);
    const col   = document.getElementById(`col-${status}`);
    const count = document.getElementById(`count-${status}`);
    if (!col) continue;
    count.textContent = cards.length;

    if (!cards.length) {
      col.innerHTML = `<div style="text-align:center;padding:28px 12px;color:var(--text-muted);font-size:0.8rem">Không có task</div>`;
      continue;
    }
    col.innerHTML = cards.map(t => renderTaskCard(t)).join('');

    // Bind events
    col.querySelectorAll('.task-card').forEach(card => {
      card.addEventListener('click', e => {
        if (!e.target.closest('.task-actions') && !e.target.closest('.time-badge')) {
          const task = allTasks.find(t => t.id === parseInt(card.dataset.id));
          if (task) openTaskModal(task);
        }
      });
      card.querySelector('.btn-edit-task')?.addEventListener('click', e => {
        e.stopPropagation();
        const task = allTasks.find(t => t.id === parseInt(card.dataset.id));
        openTaskModal(task);
      });
      card.querySelector('.btn-delete-task')?.addEventListener('click', e => {
        e.stopPropagation();
        const id = parseInt(card.dataset.id);
        modal.confirm({
          title: 'Xóa task', message: 'Bạn có chắc muốn xóa task này?',
          confirmText: 'Xóa', type: 'danger',
          onConfirm: async () => {
            try { await api.delete('/tasks/' + id); toast.success('Đã xóa task'); loadAndRenderTasks(); }
            catch (err) { toast.error('Lỗi', err.message); }
          }
        });
      });
      // Quick status change
      card.querySelector('.btn-status-todo')?.addEventListener('click',        e => { e.stopPropagation(); quickStatusChange(card.dataset.id, 'todo'); });
      card.querySelector('.btn-status-inprogress')?.addEventListener('click',  e => { e.stopPropagation(); quickStatusChange(card.dataset.id, 'in_progress'); });
      card.querySelector('.btn-status-done')?.addEventListener('click',        e => { e.stopPropagation(); quickStatusChange(card.dataset.id, 'done'); });
    });
  }
}

async function quickStatusChange(id, status) {
  try {
    await api.patch('/tasks/' + id + '/status', { status });
    loadAndRenderTasks();
  } catch (e) { toast.error('Lỗi', e.message); }
}

function renderTaskCard(t) {
  const colors  = { todo: '#6366f1', in_progress: '#f59e0b', done: '#10b981' };
  const overdue = isOverdue(t.due_date) && t.status !== 'done';
  const timeStr = t.start_time && t.end_time
    ? `${t.start_time} → ${t.end_time}`
    : t.start_time ? `Bắt đầu ${t.start_time}` : null;
  const durationStr = fmtMins(t.actual_minutes);

  return `
    <div class="task-card" data-id="${t.id}" style="border-left:3px solid ${colors[t.status]}">
      <div class="task-title">${escHtml(t.title)}</div>
      ${t.description ? `<div class="task-desc">${escHtml(t.description)}</div>` : ''}

      ${timeStr || durationStr ? `
        <div class="time-badge" style="display:flex;align-items:center;gap:6px;margin:6px 0;font-size:0.75rem;color:var(--accent)">
          <i class="fa-regular fa-clock"></i>
          ${timeStr ? `<span>${timeStr}</span>` : ''}
          ${durationStr ? `<span style="background:rgba(6,182,212,0.15);padding:1px 7px;border-radius:99px;font-weight:600">${durationStr}</span>` : ''}
        </div>
      ` : ''}

      <div class="task-footer">
        <span class="badge priority-${t.priority}">${priorityName(t.priority)}</span>
        ${t.due_date ? `<span class="task-due ${overdue ? 'overdue' : ''}"><i class="fa-regular fa-calendar"></i> ${formatDate(t.due_date)}</span>` : ''}
        <div class="task-actions" style="display:flex;gap:3px;opacity:0;transition:var(--transition)">
          <button class="btn btn-ghost btn-icon btn-sm btn-edit-task" title="Sửa"><i class="fa-solid fa-pen"></i></button>
          <button class="btn btn-ghost btn-icon btn-sm btn-delete-task" title="Xóa" style="color:var(--danger)"><i class="fa-solid fa-trash"></i></button>
        </div>
      </div>
    </div>
  `;
}

// ── Task Modal (Add / Edit) with Template Picker + Time ───────────────────────
function openTaskModal(task = null) {
  const isEdit = !!task;
  const statusOptions = ['todo','in_progress','done'].map(s =>
    `<option value="${s}" ${task?.status === s ? 'selected' : ''}>${statusName(s)}</option>`).join('');
  const priorityOptions = ['low','medium','high'].map(p =>
    `<option value="${p}" ${task ? task.priority === p ? 'selected' : '' : p === 'medium' ? 'selected' : ''}>${priorityName(p)}</option>`).join('');

  modal.open({
    title: isEdit ? '✏️ Sửa task' : '➕ Thêm task mới',
    size: 'lg',
    body: `
      ${!isEdit && allTemplates.length ? `
        <div style="margin-bottom:14px">
          <label class="form-label" style="margin-bottom:6px">📋 Chọn từ mẫu công việc</label>
          <div style="display:flex;gap:8px;flex-wrap:wrap;max-height:130px;overflow-y:auto;padding:4px 0" id="template-chips">
            ${allTemplates.map(tp => `
              <button class="template-chip" data-id="${tp.id}"
                style="padding:5px 12px;border-radius:99px;border:1px solid var(--border);background:var(--bg-input);
                       color:var(--text-secondary);font-size:0.78rem;cursor:pointer;transition:var(--transition);
                       display:flex;align-items:center;gap:5px;white-space:nowrap">
                ${tp.is_shared ? '👥' : '👤'}
                <span class="badge priority-${tp.priority}" style="font-size:0.65rem;padding:1px 5px">${priorityName(tp.priority)}</span>
                ${escHtml(tp.title)}
              </button>
            `).join('')}
          </div>
          <div class="divider" style="margin:10px 0 14px"></div>
        </div>
      ` : ''}

      <div class="form-group">
        <label class="form-label">Tiêu đề <span style="color:var(--danger)">*</span></label>
        <input type="text" class="form-control" id="task-title" value="${task ? escHtml(task.title) : ''}" placeholder="Nhập tiêu đề task...">
      </div>
      <div class="form-group">
        <label class="form-label">Mô tả</label>
        <textarea class="form-control" id="task-desc" placeholder="Mô tả chi tiết..." rows="2">${task ? escHtml(task.description || '') : ''}</textarea>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">Trạng thái</label>
          <select class="form-control" id="task-status">${statusOptions}</select>
        </div>
        <div class="form-group">
          <label class="form-label">Ưu tiên</label>
          <select class="form-control" id="task-priority">${priorityOptions}</select>
        </div>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">Ngày task</label>
          <input type="date" class="form-control" id="task-date" value="${task ? task.task_date : today()}">
        </div>
        <div class="form-group">
          <label class="form-label">Deadline</label>
          <input type="date" class="form-control" id="task-due" value="${task?.due_date || ''}">
        </div>
      </div>

      <!-- Time tracking section -->
      <div style="background:rgba(6,182,212,0.06);border:1px solid rgba(6,182,212,0.2);border-radius:var(--radius-md);padding:14px;margin-top:4px">
        <div style="font-size:0.78rem;font-weight:600;color:var(--accent);text-transform:uppercase;letter-spacing:.05em;margin-bottom:10px">
          <i class="fa-regular fa-clock"></i> Theo dõi thời gian
        </div>
        <div class="form-row">
          <div class="form-group" style="margin:0">
            <label class="form-label">Giờ bắt đầu</label>
            <input type="time" class="form-control" id="task-start-time" value="${task?.start_time || ''}">
          </div>
          <div class="form-group" style="margin:0">
            <label class="form-label">Giờ kết thúc</label>
            <input type="time" class="form-control" id="task-end-time" value="${task?.end_time || ''}">
          </div>
          <div class="form-group" style="margin:0">
            <label class="form-label">Thời lượng</label>
            <div class="form-control" id="task-duration-display"
                 style="background:var(--bg-dark);display:flex;align-items:center;gap:6px;color:var(--accent);font-weight:600">
              <i class="fa-solid fa-stopwatch"></i>
              <span id="duration-text">${fmtMins(task?.actual_minutes) || '–'}</span>
            </div>
          </div>
        </div>
        <div style="font-size:0.75rem;color:var(--text-muted);margin-top:6px">
          💡 Nhập giờ bắt đầu và kết thúc để tự động tính thời lượng
        </div>
      </div>
    `,
    footer: `
      ${!isEdit ? `<button class="btn btn-ghost btn-sm" id="btn-save-as-template" title="Lưu làm mẫu" style="margin-right:auto"><i class="fa-solid fa-bookmark"></i> Lưu làm mẫu</button>` : ''}
      <button class="btn btn-secondary" id="task-modal-cancel">Hủy</button>
      <button class="btn btn-primary" id="task-modal-save"><i class="fa-solid fa-save"></i> ${isEdit ? 'Lưu thay đổi' : 'Thêm task'}</button>
    `
  });

  // Template chip click → fill form
  document.querySelectorAll('.template-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      const tpl = allTemplates.find(t => t.id === parseInt(chip.dataset.id));
      if (!tpl) return;
      document.getElementById('task-title').value = tpl.title;
      document.getElementById('task-desc').value  = tpl.description || '';
      document.getElementById('task-priority').value = tpl.priority;
      // Highlight selected chip
      document.querySelectorAll('.template-chip').forEach(c => c.style.background = 'var(--bg-input)');
      chip.style.background = 'rgba(99,102,241,0.2)';
      chip.style.borderColor = 'var(--primary)';
      chip.style.color = 'var(--primary)';
      document.getElementById('task-title').focus();
    });
  });

  // Auto-calculate duration
  const calcDuration = () => {
    const st = document.getElementById('task-start-time').value;
    const et = document.getElementById('task-end-time').value;
    const txt = document.getElementById('duration-text');
    if (st && et) {
      const [sh, sm] = st.split(':').map(Number);
      const [eh, em] = et.split(':').map(Number);
      const diff = (eh * 60 + em) - (sh * 60 + sm);
      txt.textContent = diff > 0 ? fmtMins(diff) : '⚠️ Sai giờ';
    } else {
      txt.textContent = '–';
    }
  };
  document.getElementById('task-start-time').addEventListener('change', calcDuration);
  document.getElementById('task-end-time').addEventListener('change', calcDuration);

  document.getElementById('task-modal-cancel').onclick = () => modal.close();
  document.getElementById('task-title').focus();

  // Save as template
  document.getElementById('btn-save-as-template')?.addEventListener('click', async () => {
    const title = document.getElementById('task-title').value.trim();
    if (!title) { toast.warning('Thiếu tiêu đề', 'Nhập tiêu đề trước khi lưu mẫu'); return; }
    try {
      const tpl = await api.post('/templates', {
        title, description: document.getElementById('task-desc').value.trim(),
        priority: document.getElementById('task-priority').value, is_shared: false
      });
      allTemplates.push(tpl);
      toast.success('Đã lưu làm mẫu!', `"${tpl.title}" đã được lưu vào mẫu cá nhân`);
    } catch (e) { toast.error('Lỗi', e.message); }
  });

  // Save task
  document.getElementById('task-modal-save').onclick = async () => {
    const title = document.getElementById('task-title').value.trim();
    if (!title) { toast.warning('Thiếu thông tin', 'Vui lòng nhập tiêu đề'); return; }

    const st = document.getElementById('task-start-time').value;
    const et = document.getElementById('task-end-time').value;
    let actual_minutes = 0;
    if (st && et) {
      const [sh, sm] = st.split(':').map(Number);
      const [eh, em] = et.split(':').map(Number);
      const diff = (eh * 60 + em) - (sh * 60 + sm);
      if (diff > 0) actual_minutes = diff;
    }

    const body = {
      title, description: document.getElementById('task-desc').value.trim(),
      status: document.getElementById('task-status').value,
      priority: document.getElementById('task-priority').value,
      task_date: document.getElementById('task-date').value,
      due_date: document.getElementById('task-due').value || null,
      start_time: st || null, end_time: et || null, actual_minutes
    };

    try {
      if (isEdit) { await api.put('/tasks/' + task.id, body); toast.success('Đã cập nhật task'); }
      else        { await api.post('/tasks', body);          toast.success('Đã thêm task mới'); }
      modal.close();
      loadAndRenderTasks();
    } catch (err) { toast.error('Lỗi', err.message); }
  };
}

// ── Template Manager Modal ────────────────────────────────────────────────────
async function openTemplateManager() {
  try { allTemplates = await api.get('/templates'); } catch {}

  const renderList = () => {
    if (!allTemplates.length) return `
      <div class="empty-state" style="padding:32px">
        <div class="empty-icon">📋</div>
        <h3>Chưa có mẫu nào</h3>
        <p>Tạo mẫu để nhanh chóng thêm các task lặp lại</p>
      </div>`;
    return `
      <div style="display:flex;flex-direction:column;gap:8px">
        ${allTemplates.map(tp => `
          <div style="display:flex;align-items:center;gap:10px;padding:10px 12px;background:var(--bg-dark);border:1px solid var(--border);border-radius:var(--radius-md)">
            <div style="flex:1;overflow:hidden">
              <div style="font-weight:600;font-size:0.875rem">${escHtml(tp.title)}</div>
              ${tp.description ? `<div style="font-size:0.78rem;color:var(--text-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escHtml(tp.description)}</div>` : ''}
            </div>
            <span class="badge priority-${tp.priority}">${priorityName(tp.priority)}</span>
            <span class="badge ${tp.is_shared ? 'badge-info' : 'badge-muted'}">${tp.is_shared ? '👥 Dùng chung' : '👤 Cá nhân'}</span>
            <button class="btn btn-ghost btn-icon btn-sm btn-del-tpl" data-id="${tp.id}" style="color:var(--danger)"><i class="fa-solid fa-trash"></i></button>
          </div>
        `).join('')}
      </div>`;
  };

  const canShareTemplates = ['super_admin','manager','team_leader'].includes(window.currentUser?.role);

  const m = modal.open({
    title: '📋 Quản lý mẫu công việc',
    size: 'lg',
    body: `
      <!-- Add new template form -->
      <div style="background:rgba(99,102,241,0.06);border:1px solid rgba(99,102,241,0.2);border-radius:var(--radius-md);padding:16px;margin-bottom:16px">
        <div style="font-size:0.8rem;font-weight:600;color:var(--primary);margin-bottom:10px">➕ Thêm mẫu mới</div>
        <div class="form-row" style="margin-bottom:10px">
          <div class="form-group" style="margin:0">
            <input type="text" class="form-control" id="tpl-title" placeholder="Tiêu đề mẫu...">
          </div>
          <div class="form-group" style="margin:0">
            <select class="form-control" id="tpl-priority">
              <option value="low">🟢 Thấp</option>
              <option value="medium" selected>🟡 Trung bình</option>
              <option value="high">🔴 Cao</option>
            </select>
          </div>
        </div>
        <div class="form-group" style="margin-bottom:10px">
          <textarea class="form-control" id="tpl-desc" placeholder="Mô tả (tuỳ chọn)..." rows="2"></textarea>
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between">
          ${canShareTemplates ? `
            <label class="toggle-wrapper" style="font-size:0.85rem;color:var(--text-secondary)">
              <div class="toggle" id="tpl-shared-toggle"></div>
              <span>Dùng chung với team</span>
            </label>
          ` : '<span></span>'}
          <button class="btn btn-primary btn-sm" id="btn-add-template"><i class="fa-solid fa-plus"></i> Thêm mẫu</button>
        </div>
      </div>

      <!-- Template list -->
      <div id="template-list">${renderList()}</div>
    `
  });

  // Toggle shared
  let isShared = false;
  document.getElementById('tpl-shared-toggle')?.addEventListener('click', function() {
    isShared = !isShared;
    this.classList.toggle('on', isShared);
  });

  // Add template
  document.getElementById('btn-add-template')?.addEventListener('click', async () => {
    const title = document.getElementById('tpl-title').value.trim();
    if (!title) { toast.warning('Thiếu tiêu đề', ''); return; }
    try {
      const tpl = await api.post('/templates', {
        title, description: document.getElementById('tpl-desc').value.trim(),
        priority: document.getElementById('tpl-priority').value, is_shared: isShared
      });
      allTemplates.push(tpl);
      document.getElementById('tpl-title').value = '';
      document.getElementById('tpl-desc').value  = '';
      document.getElementById('template-list').innerHTML = renderList();
      bindDeleteBtns();
      toast.success('Đã thêm mẫu!');
    } catch (e) { toast.error('Lỗi', e.message); }
  });

  function bindDeleteBtns() {
    document.querySelectorAll('.btn-del-tpl').forEach(btn => {
      btn.addEventListener('click', async () => {
        try {
          await api.delete('/templates/' + btn.dataset.id);
          allTemplates = allTemplates.filter(t => t.id !== parseInt(btn.dataset.id));
          document.getElementById('template-list').innerHTML = renderList();
          bindDeleteBtns();
          toast.success('Đã xóa mẫu');
        } catch (e) { toast.error('Lỗi', e.message); }
      });
    });
  }
  bindDeleteBtns();
}

// Expose for dashboard
window.openTaskModal = openTaskModal;

import { requireAuth } from './auth.js';
import { renderLayout } from './navigation.js';
import { api } from './api.js';
import { escapeHtml, statusBadge, showToast } from './ui.js';

let currentUser = null;

async function loadAll() {
  try {
    const [users, logs, configs] = await Promise.all([
      api.get('/users'),
      api.get('/audit-logs', { size: 30 }),
      api.get('/config'),
    ]);

    document.getElementById('ua-users-list').innerHTML = users
      .map(
        (u) => `
      <div class="flex justify-between items-center text-xs" style="padding:8px 0;border-bottom:1px solid var(--border-color);">
        <div>
          <div class="font-semibold">${escapeHtml(u.fullName)}</div>
          <div class="text-muted">${escapeHtml(u.email)} · ${escapeHtml(u.role)}</div>
        </div>
        <button type="button" class="btn btn-sm ${u.active ? 'btn-success' : 'btn-danger'} ua-toggle" data-id="${u.id}" data-active="${u.active}" data-role="${u.role}">
          ${u.active ? 'Active' : 'Inactive'}
        </button>
      </div>`
      )
      .join('');

    document.querySelectorAll('.ua-toggle').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          await api.put(`/users/${btn.dataset.id}/status`, {
            active: btn.dataset.active !== 'true',
            role: btn.dataset.role,
          });
          showToast('User status updated');
          loadAll();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });

    const isAdmin = currentUser.role === 'ADMIN';
    document.getElementById('ua-config-list').innerHTML = configs
      .map(
        (c) => `
      <div class="flex justify-between items-center gap-2" style="padding:8px 10px;background:#f8fafc;border:1px solid var(--border-color);border-radius:8px;">
        <div>
          <div class="text-xs font-semibold" style="font-family:monospace;">${escapeHtml(c.configKey)}</div>
          <div class="text-xs text-muted">${escapeHtml(c.description)}</div>
        </div>
        <div class="flex gap-2 items-center">
          <input type="text" class="input ua-cfg-val" data-key="${escapeHtml(c.configKey)}" data-desc="${escapeHtml(c.description || '')}" value="${escapeHtml(c.configValue)}" ${isAdmin ? '' : 'disabled'} style="width:70px;text-align:center;" />
          ${isAdmin ? `<button type="button" class="btn btn-primary btn-sm ua-cfg-save" data-key="${escapeHtml(c.configKey)}">Save</button>` : ''}
        </div>
      </div>`
      )
      .join('');

    document.querySelectorAll('.ua-cfg-save').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const input = document.querySelector(`.ua-cfg-val[data-key="${btn.dataset.key}"]`);
        try {
          await api.put('/config', { configKey: btn.dataset.key, configValue: input.value, description: input.dataset.desc });
          showToast(`Saved ${btn.dataset.key}`);
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });

    const logList = logs.content || [];
    document.getElementById('ua-audit-tbody').innerHTML = logList
      .map(
        (l) => `<tr>
          <td class="text-muted" style="white-space:nowrap;">${new Date(l.createdAt).toLocaleString()}</td>
          <td class="font-semibold">${escapeHtml(l.actorEmail)} (${escapeHtml(l.actorRole)})</td>
          <td>${statusBadge(l.action)}</td>
          <td class="text-muted">${escapeHtml(l.entityType)} #${escapeHtml(l.entityId)}</td>
          <td>${escapeHtml(l.details)}</td>
        </tr>`
      )
      .join('');
  } catch (err) {
    showToast(err.message || 'Failed to load audit data', 'error');
  }
}

(async () => {
  currentUser = await requireAuth(['ADMIN', 'RESOURCE_MANAGER']);
  if (!currentUser) return;
  renderLayout(currentUser, '/pages/users-audit.html');

  document.getElementById('ua-user-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api.post('/users', {
        fullName: document.getElementById('ua-name').value.trim(),
        email: document.getElementById('ua-email').value.trim(),
        password: document.getElementById('ua-pwd').value,
        role: document.getElementById('ua-role').value,
      });
      showToast('User account created');
      e.target.reset();
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  await loadAll();
})();

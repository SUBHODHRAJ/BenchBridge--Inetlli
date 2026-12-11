import { requireAuth } from './auth.js';
import { renderLayout } from './navigation.js';
import { api } from './api.js';
import { escapeHtml, statusBadge, showToast, openModal, closeModal } from './ui.js';

let currentUser = null;
let rejectTargetId = null;

async function loadAllocations() {
  const tbody = document.getElementById('alloc-tbody');
  tbody.innerHTML = '<tr><td colspan="7" class="loading-state">Loading allocations...</td></tr>';

  const isRm = currentUser.role === 'ADMIN' || currentUser.role === 'RESOURCE_MANAGER';
  const isPm = currentUser.role === 'PROJECT_MANAGER';

  try {
    const params = currentUser.role === 'EMPLOYEE' && currentUser.employeeId
      ? { employeeId: currentUser.employeeId }
      : {};
    const list = await api.get('/allocations', params);

    if (!list.length) {
      tbody.innerHTML = '<tr><td colspan="7" class="empty-state">No allocation records found.</td></tr>';
      return;
    }

    tbody.innerHTML = list
      .map(
        (a) => `<tr>
          <td>
            <div class="font-semibold">${escapeHtml(a.employeeName)}</div>
            <div class="text-xs text-muted">${escapeHtml(a.employeeCode)} · ${escapeHtml(a.departmentName)}</div>
          </td>
          <td>
            <div class="font-semibold">${escapeHtml(a.projectName)}</div>
            <div class="text-xs text-muted">${escapeHtml(a.projectCode)}</div>
          </td>
          <td class="font-semibold" style="color:var(--indigo-700);">${a.matchScoreAtAllocation != null ? `${a.matchScoreAtAllocation}%` : '—'}</td>
          <td class="text-xs text-muted">${escapeHtml(a.startDate)} → ${escapeHtml(a.endDate || 'Ongoing')}</td>
          <td>${statusBadge(a.status)}</td>
          <td class="text-xs text-muted">
            <div>${escapeHtml(a.approvedByName || (a.status === 'PENDING_APPROVAL' ? 'Awaiting RM' : '—'))}</div>
            ${a.notes ? `<div style="max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(a.notes)}</div>` : ''}
          </td>
          <td style="text-align:right;">
            <div class="flex gap-2" style="justify-content:flex-end;">
              ${a.status === 'SHORTLISTED' && (isPm || isRm) ? `<button type="button" class="btn btn-primary btn-sm a-submit" data-id="${a.id}">Submit</button>` : ''}
              ${
                a.status === 'PENDING_APPROVAL' && isRm
                  ? `<button type="button" class="btn btn-success btn-sm a-approve" data-id="${a.id}">Approve</button>
                     <button type="button" class="btn btn-danger btn-sm a-reject" data-id="${a.id}">Reject</button>`
                  : ''
              }
              ${
                (a.status === 'SHORTLISTED' || a.status === 'PENDING_APPROVAL' || (a.status === 'APPROVED' && isRm)) && (isRm || isPm)
                  ? `<button type="button" class="btn btn-outline btn-sm a-cancel" data-id="${a.id}">Cancel</button>`
                  : ''
              }
              <button type="button" class="btn btn-outline btn-sm a-hist" data-id="${a.id}">History</button>
            </div>
          </td>
        </tr>`
      )
      .join('');

    tbody.querySelectorAll('.a-submit').forEach((btn) => btn.addEventListener('click', async () => {
      try { await api.put(`/allocations/${btn.dataset.id}/submit`); showToast('Submitted for RM approval'); loadAllocations(); }
      catch (err) { showToast(err.message, 'error'); }
    }));

    tbody.querySelectorAll('.a-approve').forEach((btn) => btn.addEventListener('click', async () => {
      try { await api.put(`/allocations/${btn.dataset.id}/approve`, { remarks: 'Approved by Resource Manager' }); showToast('Allocation approved! Employee is now ALLOCATED.'); loadAllocations(); }
      catch (err) { showToast(err.message, 'error'); }
    }));

    tbody.querySelectorAll('.a-reject').forEach((btn) => btn.addEventListener('click', () => {
      rejectTargetId = btn.dataset.id;
      document.getElementById('reject-modal-title').textContent = `Reject Allocation Request #${rejectTargetId}`;
      document.getElementById('reject-reason').value = '';
      openModal('reject-modal');
    }));

    tbody.querySelectorAll('.a-cancel').forEach((btn) => btn.addEventListener('click', async () => {
      try { await api.put(`/allocations/${btn.dataset.id}/cancel`, { remarks: 'Cancelled by requester/manager' }); showToast('Allocation cancelled'); loadAllocations(); }
      catch (err) { showToast(err.message, 'error'); }
    }));

    tbody.querySelectorAll('.a-hist').forEach((btn) => btn.addEventListener('click', async () => {
      const card = document.getElementById('alloc-history-card');
      card.classList.remove('hidden');
      document.getElementById('alloc-history-title').textContent = `Allocation #${btn.dataset.id} Audit History`;
      const history = await api.get(`/allocations/${btn.dataset.id}/history`);
      document.getElementById('alloc-history-list').innerHTML = history
        .map(
          (h) => `<div class="flex justify-between text-xs" style="padding:10px 12px;border:1px solid var(--border-color);border-radius:8px;background:#f8fafc;margin-bottom:8px;">
            <div><strong>${escapeHtml(h.previousStatus || 'NEW')} → ${escapeHtml(h.newStatus)}</strong> by ${escapeHtml(h.changedByName)} — <span class="text-muted">${escapeHtml(h.remarks)}</span></div>
            <div class="text-muted">${new Date(h.changedAt).toLocaleString()}</div>
          </div>`
        )
        .join('');
    }));
  } catch (err) {
    showToast(err.message || 'Failed to load allocations', 'error');
  }
}

(async () => {
  currentUser = await requireAuth();
  if (!currentUser) return;
  renderLayout(currentUser, '/pages/allocations.html');

  const isRm = currentUser.role === 'ADMIN' || currentUser.role === 'RESOURCE_MANAGER';
  const isPm = currentUser.role === 'PROJECT_MANAGER';
  if (isRm) {
    document.getElementById('alloc-title').textContent = 'Allocation Approval Center';
    document.getElementById('alloc-sub').textContent = 'Review match scores, verify availability, and approve or reject incoming allocation requests';
  } else if (isPm) {
    document.getElementById('alloc-title').textContent = 'Staffing & Allocation Tracker';
    document.getElementById('alloc-sub').textContent = 'Track shortlisted candidates, submit requests for RM approval, and monitor staffing status';
  }

  document.getElementById('close-reject-modal').addEventListener('click', () => closeModal('reject-modal'));
  document.getElementById('cancel-reject-modal').addEventListener('click', () => closeModal('reject-modal'));
  document.getElementById('reject-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api.put(`/allocations/${rejectTargetId}/reject`, { remarks: document.getElementById('reject-reason').value.trim() });
      showToast('Allocation request rejected');
      closeModal('reject-modal');
      loadAllocations();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  await loadAllocations();
})();

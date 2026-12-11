import { requireAuth } from './auth.js';
import { renderLayout } from './navigation.js';
import { api } from './api.js';
import { escapeHtml, statusBadge, showToast, renderIcons } from './ui.js';

async function loadPaths(empId) {
  const container = document.getElementById('lp-paths');
  if (!empId) return;
  container.innerHTML = '<div class="card loading-state">Loading roadmaps...</div>';

  try {
    const paths = await api.get(`/learning/paths/${empId}`);
    if (!paths.length) {
      container.innerHTML = '<div class="card empty-state">No learning roadmaps generated yet. Go to <strong>Skill Gap Analysis</strong> to generate one for a target project.</div>';
      return;
    }

    container.innerHTML = paths
      .map(
        (path) => `
      <div class="card">
        <div class="flex flex-wrap justify-between items-center gap-2 mb-4">
          <div>
            <h3 style="margin:0;font-size:1.1rem;font-weight:700;">${escapeHtml(path.title)}</h3>
            <div class="text-xs text-muted mt-1">${path.completedItems} of ${path.totalItems} modules completed · ${path.totalEstimatedHours} estimated hours</div>
          </div>
          ${statusBadge(path.status)}
        </div>
        <div style="display:flex;flex-direction:column;gap:10px;">
          ${(path.items || [])
            .map(
              (item) => `
            <div class="flex flex-wrap justify-between items-center gap-4" style="padding:14px;background:#f8fafc;border:1px solid var(--border-color);border-radius:8px;">
              <div>
                <div class="flex flex-wrap items-center gap-2">
                  <span class="font-semibold">${escapeHtml(item.skillName)}</span>
                  ${statusBadge(item.progressStatus)}
                  <span class="chip">Priority: ${escapeHtml(item.priority)}</span>
                  ${item.reassessmentRequested ? '<span class="badge badge-amber">Reassessment Requested</span>' : ''}
                </div>
                <div class="text-sm mt-1 flex flex-wrap items-center gap-2">
                  <span>${escapeHtml(item.resource.title)}</span>
                  <span class="text-xs text-muted">(${escapeHtml(item.resource.resourceType)} · ${item.estimatedHours}h)</span>
                  <a href="${escapeHtml(item.resource.resourceUrl)}" target="_blank" rel="noopener noreferrer" class="text-xs font-semibold">Open ↗</a>
                </div>
              </div>
              <div class="flex items-center gap-2">
                <select class="select lp-prog-sel" data-prog-id="${item.progressId}" data-notes="${escapeHtml(item.notes || '')}" style="width:130px;padding:5px 8px;font-size:0.75rem;">
                  <option value="NOT_STARTED" ${item.progressStatus === 'NOT_STARTED' ? 'selected' : ''}>Not Started</option>
                  <option value="IN_PROGRESS" ${item.progressStatus === 'IN_PROGRESS' ? 'selected' : ''}>In Progress</option>
                  <option value="COMPLETED" ${item.progressStatus === 'COMPLETED' ? 'selected' : ''}>Completed</option>
                </select>
                ${
                  item.progressStatus === 'COMPLETED' && !item.reassessmentRequested
                    ? `<button type="button" class="btn btn-primary btn-sm lp-reassess" data-prog-id="${item.progressId}">Request Reassessment</button>`
                    : ''
                }
              </div>
            </div>`
            )
            .join('')}
        </div>
      </div>`
      )
      .join('');

    container.querySelectorAll('.lp-prog-sel').forEach((sel) => {
      sel.addEventListener('change', async () => {
        const status = sel.value;
        const percent = status === 'COMPLETED' ? 100 : status === 'IN_PROGRESS' ? 50 : 0;
        try {
          await api.put(`/learning/progress/${sel.dataset.progId}`, {
            progressStatus: status,
            progressPercent: percent,
            requestReassessment: false,
            notes: sel.dataset.notes || null,
          });
          showToast('Learning progress updated');
          loadPaths(empId);
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });

    container.querySelectorAll('.lp-reassess').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          await api.put(`/learning/progress/${btn.dataset.progId}`, {
            progressStatus: 'COMPLETED',
            progressPercent: 100,
            requestReassessment: true,
            notes: 'Completed module; requesting manager skill reassessment',
          });
          showToast('Reassessment requested!');
          loadPaths(empId);
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });

    renderIcons();
  } catch (err) {
    container.innerHTML = `<div class="card empty-state">${escapeHtml(err.message)}</div>`;
  }
}

(async () => {
  const user = await requireAuth();
  if (!user) return;
  renderLayout(user, '/pages/learning-paths.html');

  const params = new URLSearchParams(window.location.search);
  const resources = await api.get('/learning/resources');
  document.getElementById('lp-cat-title').textContent = `Enterprise Learning Resource Catalog (${resources.length})`;
  document.getElementById('lp-catalog').innerHTML = resources
    .map(
      (r) => `
    <div class="card" style="padding:14px;display:flex;flex-direction:column;justify-content:space-between;">
      <div>
        <div class="flex justify-between text-xs font-semibold" style="color:var(--indigo-700);">
          <span>${escapeHtml(r.skillName)}</span>
          <span>${escapeHtml(r.resourceType)}</span>
        </div>
        <div class="font-semibold text-sm mt-1">${escapeHtml(r.title)}</div>
        <div class="text-xs text-muted mt-1">${escapeHtml(r.difficultyLevel)} · ${r.estimatedHours} hrs</div>
      </div>
      <a href="${escapeHtml(r.resourceUrl)}" target="_blank" rel="noopener noreferrer" class="text-xs font-semibold mt-2">Launch Resource ↗</a>
    </div>`
    )
    .join('');

  if (user.role === 'EMPLOYEE') {
    const me = await api.get('/employees/me');
    await loadPaths(me.id);
  } else {
    const eRes = await api.get('/employees', { size: 50 });
    const list = eRes.content || [];
    const sel = document.getElementById('lp-emp');
    sel.classList.remove('hidden');
    list.forEach((e) => sel.insertAdjacentHTML('beforeend', `<option value="${e.id}">${escapeHtml(e.employeeCode)} — ${escapeHtml(e.fullName)}</option>`));
    if (params.get('employeeId')) sel.value = params.get('employeeId');
    sel.addEventListener('change', () => loadPaths(sel.value));
    if (sel.value) await loadPaths(sel.value);
  }
})();

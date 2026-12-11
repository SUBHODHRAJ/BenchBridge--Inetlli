import { requireAuth } from './auth.js';
import { renderLayout } from './navigation.js';
import { api } from './api.js';
import { escapeHtml, showToast } from './ui.js';

let projects = [];
let skills = [];
let rows = [];

function renderRows() {
  const total = rows.reduce((s, r) => s + Number(r.importanceWeight || 0), 0);
  const badge = document.getElementById('pd-weight-badge');
  badge.textContent = `Total Weight: ${total}% / 100%`;
  badge.className = `badge ${total === 100 ? 'badge-green' : 'badge-red'}`;
  document.getElementById('pd-save-btn').disabled = total !== 100;

  const container = document.getElementById('pd-rows');
  container.innerHTML = rows
    .map(
      (r, idx) => `
    <div style="display:grid;grid-template-columns:2fr 1fr 1fr 1fr auto auto;gap:10px;align-items:center;padding:10px;background:#f8fafc;border:1px solid var(--border-color);border-radius:8px;">
      <select class="select pd-skill" data-idx="${idx}" required>
        <option value="">Select Skill...</option>
        ${skills.map((s) => `<option value="${s.id}" ${String(s.id) === String(r.skillId) ? 'selected' : ''}>${escapeHtml(s.name)} (${escapeHtml(s.category)})</option>`).join('')}
      </select>
      <select class="select pd-prof" data-idx="${idx}">
        ${[1, 2, 3, 4, 5].map((l) => `<option value="${l}" ${l === Number(r.requiredProficiency) ? 'selected' : ''}>Level ${l}</option>`).join('')}
      </select>
      <input type="number" min="1" max="100" required class="input pd-weight" data-idx="${idx}" value="${r.importanceWeight}" placeholder="Weight %" />
      <input type="number" step="0.5" min="0" required class="input pd-exp" data-idx="${idx}" value="${r.minYearsExperience}" placeholder="Min Yrs" />
      <label class="text-xs flex items-center gap-2"><input type="checkbox" class="pd-mand" data-idx="${idx}" ${r.mandatory ? 'checked' : ''} /> Mand.</label>
      <button type="button" class="btn btn-outline btn-sm pd-del" data-idx="${idx}" style="color:#dc2626;">✕</button>
    </div>`
    )
    .join('');

  container.querySelectorAll('.pd-skill').forEach((el) => el.addEventListener('change', () => { rows[el.dataset.idx].skillId = el.value; }));
  container.querySelectorAll('.pd-prof').forEach((el) => el.addEventListener('change', () => { rows[el.dataset.idx].requiredProficiency = Number(el.value); }));
  container.querySelectorAll('.pd-exp').forEach((el) => el.addEventListener('input', () => { rows[el.dataset.idx].minYearsExperience = Number(el.value || 0); }));
  container.querySelectorAll('.pd-mand').forEach((el) => el.addEventListener('change', () => { rows[el.dataset.idx].mandatory = el.checked; }));
  container.querySelectorAll('.pd-weight').forEach((el) => el.addEventListener('input', () => {
    rows[el.dataset.idx].importanceWeight = Number(el.value || 0);
    const t = rows.reduce((s, r) => s + Number(r.importanceWeight || 0), 0);
    badge.textContent = `Total Weight: ${t}% / 100%`;
    badge.className = `badge ${t === 100 ? 'badge-green' : 'badge-red'}`;
    document.getElementById('pd-save-btn').disabled = t !== 100;
  }));
  container.querySelectorAll('.pd-del').forEach((el) => el.addEventListener('click', () => {
    rows.splice(Number(el.dataset.idx), 1);
    renderRows();
  }));
}

function selectProject(id) {
  const proj = projects.find((p) => String(p.id) === String(id));
  rows = (proj?.requirements || []).map((r) => ({
    skillId: String(r.skillId),
    requiredProficiency: r.requiredProficiency,
    importanceWeight: r.importanceWeight,
    mandatory: r.mandatory,
    minYearsExperience: r.minYearsExperience ?? 1.0,
  }));
  renderRows();
}

(async () => {
  const user = await requireAuth(['ADMIN', 'PROJECT_MANAGER', 'RESOURCE_MANAGER']);
  if (!user) return;
  renderLayout(user, '/pages/project-details.html');

  const params = new URLSearchParams(window.location.search);
  const queryProjId = params.get('projectId');

  const [pRes, sRes] = await Promise.all([
    api.get('/projects', { size: 50, mineOnly: user.role === 'PROJECT_MANAGER' ? 'true' : '' }),
    api.get('/skills'),
  ]);
  projects = pRes.data?.content || pRes.content || [];
  skills = sRes;

  const sel = document.getElementById('pd-proj-select');
  projects.forEach((p) => sel.insertAdjacentHTML('beforeend', `<option value="${p.id}">${escapeHtml(p.projectCode)} — ${escapeHtml(p.name)}</option>`));
  if (queryProjId) sel.value = queryProjId;
  if (sel.value) selectProject(sel.value);

  sel.addEventListener('change', () => selectProject(sel.value));
  document.getElementById('pd-add-btn').addEventListener('click', () => {
    rows.push({ skillId: '', requiredProficiency: 3, importanceWeight: 0, mandatory: false, minYearsExperience: 1.0 });
    renderRows();
  });

  document.getElementById('pd-req-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const updated = await api.post(`/projects/${sel.value}/requirements`, {
        requirements: rows.map((r) => ({
          skillId: Number(r.skillId),
          requiredProficiency: Number(r.requiredProficiency),
          importanceWeight: Number(r.importanceWeight),
          mandatory: Boolean(r.mandatory),
          minYearsExperience: Number(r.minYearsExperience),
        })),
      });
      const idx = projects.findIndex((p) => String(p.id) === String(updated.id));
      if (idx >= 0) projects[idx] = updated;
      showToast('Project skill requirements updated');
    } catch (err) {
      showToast(err.message || 'Failed to save requirements', 'error');
    }
  });
})();

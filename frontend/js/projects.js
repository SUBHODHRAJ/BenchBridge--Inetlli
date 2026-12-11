import { requireAuth } from './auth.js';
import { renderLayout } from './navigation.js';
import { api } from './api.js';
import { escapeHtml, statusBadge, showToast, openModal, closeModal, renderIcons } from './ui.js';

let currentUser = null;
let allSkills = [];
let reqRows = [
  { skillId: '', requiredProficiency: 4, importanceWeight: 50, mandatory: true, minYearsExperience: 2.0 },
  { skillId: '', requiredProficiency: 3, importanceWeight: 50, mandatory: false, minYearsExperience: 1.0 },
];

function renderReqRows() {
  const total = reqRows.reduce((s, r) => s + Number(r.importanceWeight || 0), 0);
  const statusEl = document.getElementById('np-weight-status');
  statusEl.textContent = `(Total Weight: ${total}% / 100%)`;
  statusEl.style.color = total === 100 ? '#059669' : '#dc2626';

  const container = document.getElementById('np-req-rows');
  container.innerHTML = reqRows
    .map(
      (r, idx) => `
    <div style="display:grid;grid-template-columns:2fr 1fr 1fr 1fr auto;gap:6px;align-items:center;">
      <select class="select req-skill" data-idx="${idx}" required>
        <option value="">Skill...</option>
        ${allSkills.map((s) => `<option value="${s.id}" ${String(s.id) === String(r.skillId) ? 'selected' : ''}>${escapeHtml(s.name)}</option>`).join('')}
      </select>
      <select class="select req-prof" data-idx="${idx}">
        ${[1, 2, 3, 4, 5].map((l) => `<option value="${l}" ${l === Number(r.requiredProficiency) ? 'selected' : ''}>Lvl ${l}</option>`).join('')}
      </select>
      <input type="number" min="1" max="100" class="input req-weight" data-idx="${idx}" value="${r.importanceWeight}" />
      <label class="text-xs flex items-center gap-2"><input type="checkbox" class="req-mand" data-idx="${idx}" ${r.mandatory ? 'checked' : ''} /> Mand.</label>
      <button type="button" class="btn btn-outline btn-sm req-del" data-idx="${idx}" style="color:#dc2626;">✕</button>
    </div>`
    )
    .join('');

  container.querySelectorAll('.req-skill').forEach((el) => el.addEventListener('change', () => { reqRows[el.dataset.idx].skillId = el.value; }));
  container.querySelectorAll('.req-prof').forEach((el) => el.addEventListener('change', () => { reqRows[el.dataset.idx].requiredProficiency = Number(el.value); }));
  container.querySelectorAll('.req-weight').forEach((el) => el.addEventListener('input', () => {
    reqRows[el.dataset.idx].importanceWeight = Number(el.value || 0);
    const t = reqRows.reduce((s, r) => s + Number(r.importanceWeight || 0), 0);
    statusEl.textContent = `(Total Weight: ${t}% / 100%)`;
    statusEl.style.color = t === 100 ? '#059669' : '#dc2626';
  }));
  container.querySelectorAll('.req-mand').forEach((el) => el.addEventListener('change', () => { reqRows[el.dataset.idx].mandatory = el.checked; }));
  container.querySelectorAll('.req-del').forEach((el) => el.addEventListener('click', () => {
    reqRows.splice(Number(el.dataset.idx), 1);
    renderReqRows();
  }));
}

async function loadProjects() {
  const grid = document.getElementById('projects-grid');
  grid.innerHTML = '<div class="loading-state">Loading projects...</div>';
  const isPm = currentUser.role === 'PROJECT_MANAGER';
  const canMatch = ['ADMIN', 'RESOURCE_MANAGER', 'PROJECT_MANAGER'].includes(currentUser.role);

  try {
    const data = await api.get('/projects', {
      size: 50,
      mineOnly: isPm ? 'true' : '',
      search: document.getElementById('p-search').value.trim(),
      status: document.getElementById('p-status').value,
    });
    const list = data.content || [];
    if (!list.length) {
      grid.innerHTML = '<div class="card empty-state">No projects found.</div>';
      return;
    }

    grid.innerHTML = list
      .map(
        (p) => `
      <div class="card" style="display:flex;flex-direction:column;justify-content:space-between;gap:14px;">
        <div>
          <div class="flex justify-between items-center gap-2">
            <div>
              <div class="text-xs font-semibold" style="color:var(--indigo-700);">${escapeHtml(p.projectCode)} · ${escapeHtml(p.clientName)}</div>
              <h3 style="margin:4px 0 0;font-size:1.1rem;font-weight:700;">${escapeHtml(p.name)}</h3>
            </div>
            ${statusBadge(p.status)}
          </div>
          <p class="text-sm text-muted mt-2">${escapeHtml(p.description || '')}</p>
          <div class="flex flex-wrap gap-3 text-xs text-muted mt-2">
            <span>Domain: <strong>${escapeHtml(p.technologyDomain)}</strong></span>
            <span>Start: <strong>${escapeHtml(p.startDate)}</strong></span>
            <span>Staffing: <strong>${p.allocatedCount} / ${p.requiredEmployees}</strong></span>
            <span>Min Exp: <strong>${p.minExperienceYears} yrs</strong></span>
          </div>
          <div class="mt-4">
            <div class="text-xs font-semibold text-muted mb-2" style="text-transform:uppercase;">Skill Requirements</div>
            <div>${(p.requirements || [])
              .map(
                (r) => `<span class="chip" style="${r.mandatory ? 'background:#eef2ff;border-color:#c7d2fe;color:#3730a3;' : ''}">${escapeHtml(r.skillName)} · L${r.requiredProficiency} (${r.importanceWeight}%)${r.mandatory ? ' *' : ''}</span>`
              )
              .join('')}</div>
          </div>
        </div>
        ${
          canMatch
            ? `<div style="border-top:1px solid var(--border-color);padding-top:12px;display:flex;justify-content:flex-end;gap:8px;">
                ${isPm || currentUser.role === 'ADMIN' ? `<a href="/pages/project-details.html?projectId=${p.id}" class="btn btn-outline btn-sm">Edit Requirements</a>` : ''}
                <a href="/pages/matching.html?projectId=${p.id}" class="btn btn-primary btn-sm"><i data-lucide="sparkles"></i> Match Candidates</a>
              </div>`
            : ''
        }
      </div>`
      )
      .join('');
    renderIcons();
  } catch (err) {
    grid.innerHTML = `<div class="card empty-state">${escapeHtml(err.message)}</div>`;
  }
}

(async () => {
  currentUser = await requireAuth();
  if (!currentUser) return;
  renderLayout(currentUser, '/pages/projects.html');

  const isPm = currentUser.role === 'PROJECT_MANAGER';
  if (isPm) {
    document.getElementById('proj-title').textContent = 'Project Portfolio';
    document.getElementById('proj-sub').textContent = 'Create and manage your authorized projects and skill requirements';
  }
  if (isPm || currentUser.role === 'ADMIN') {
    document.getElementById('create-proj-btn').classList.remove('hidden');
  }

  allSkills = await api.get('/skills');
  document.getElementById('np-start').value = new Date().toISOString().slice(0, 10);
  renderReqRows();

  document.getElementById('p-search').addEventListener('input', loadProjects);
  document.getElementById('p-status').addEventListener('change', loadProjects);
  document.getElementById('create-proj-btn').addEventListener('click', () => openModal('proj-modal'));
  document.getElementById('close-proj-modal').addEventListener('click', () => closeModal('proj-modal'));
  document.getElementById('cancel-proj-modal').addEventListener('click', () => closeModal('proj-modal'));
  document.getElementById('add-req-row-btn').addEventListener('click', () => {
    reqRows.push({ skillId: '', requiredProficiency: 3, importanceWeight: 0, mandatory: false, minYearsExperience: 1.0 });
    renderReqRows();
  });

  document.getElementById('create-proj-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const total = reqRows.reduce((s, r) => s + Number(r.importanceWeight || 0), 0);
    if (total !== 100) {
      showToast(`Skill weights must total 100% (currently ${total}%)`, 'error');
      return;
    }
    try {
      await api.post('/projects', {
        projectCode: document.getElementById('np-code').value.trim(),
        name: document.getElementById('np-name').value.trim(),
        clientName: document.getElementById('np-client').value.trim(),
        description: document.getElementById('np-desc').value.trim(),
        technologyDomain: document.getElementById('np-domain').value.trim(),
        startDate: document.getElementById('np-start').value,
        status: 'OPEN',
        requiredEmployees: Number(document.getElementById('np-headcount').value),
        minExperienceYears: Number(document.getElementById('np-minexp').value),
        locationMode: 'HYBRID',
        priority: document.getElementById('np-prio').value,
        requirements: reqRows.map((r) => ({
          skillId: Number(r.skillId),
          requiredProficiency: Number(r.requiredProficiency),
          importanceWeight: Number(r.importanceWeight),
          mandatory: Boolean(r.mandatory),
          minYearsExperience: Number(r.minYearsExperience || 1.0),
        })),
      });
      showToast('Project created successfully');
      closeModal('proj-modal');
      loadProjects();
    } catch (err) {
      showToast(err.message || 'Failed to create project', 'error');
    }
  });

  await loadProjects();
})();

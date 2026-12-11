import { requireAuth } from './auth.js';
import { renderLayout } from './navigation.js';
import { api } from './api.js';
import { escapeHtml, statusBadge, showToast, renderIcons } from './ui.js';

let selectedIds = [];

function updateWhatIfBtn() {
  const btn = document.getElementById('m-whatif-btn');
  document.getElementById('m-sel-count').textContent = String(selectedIds.length);
  btn.classList.toggle('hidden', selectedIds.length === 0);
}

function renderResults(results) {
  const container = document.getElementById('matching-results');
  if (!results.length) {
    container.innerHTML = '<div class="card empty-state">Click <strong>Run Matching Engine</strong> to evaluate eligible candidates for this project.</div>';
    return;
  }

  container.innerHTML = results
    .map(
      (r) => `
    <div class="card">
      <div class="flex flex-wrap justify-between gap-4">
        <div class="flex gap-3" style="align-items:flex-start;">
          <input type="checkbox" class="m-pick" value="${r.employeeId}" ${selectedIds.includes(r.employeeId) ? 'checked' : ''} style="margin-top:6px;" title="Select for What-If Team Analysis" />
          <div>
            <div class="flex flex-wrap items-center gap-2">
              <a href="/pages/employee-profile.html?id=${r.employeeId}" style="font-size:1.1rem;font-weight:700;color:var(--text-primary);">${escapeHtml(r.employeeName)}</a>
              <span class="text-xs text-muted">${escapeHtml(r.employeeCode)} · ${escapeHtml(r.designation)} · ${r.yearsOfExperience} yrs</span>
              ${statusBadge(r.eligibilityStatus)}
              ${statusBadge(r.classification)}
            </div>
            <p class="text-sm text-muted mt-1">${escapeHtml(r.explanation)}</p>
          </div>
        </div>
        <div style="text-align:right;">
          <div style="font-size:1.75rem;font-weight:800;color:var(--indigo-700);">${r.compatibilityScore}%</div>
          <div class="text-xs text-muted">Match Score</div>
        </div>
      </div>

      <div class="flex flex-wrap justify-between items-center gap-3 mt-4" style="padding-top:12px;border-top:1px solid var(--border-color);">
        <div>
          ${(r.matchingSkills || []).map((s) => `<span class="badge badge-green" style="margin:2px;">✓ ${escapeHtml(s.skillName)} ${s.employeeProficiency}/${s.requiredProficiency}</span>`).join('')}
          ${(r.underdevelopedSkills || []).map((s) => `<span class="badge badge-amber" style="margin:2px;">△ ${escapeHtml(s.skillName)} ${s.employeeProficiency}/${s.requiredProficiency}</span>`).join('')}
          ${(r.missingSkills || []).map((s) => `<span class="badge badge-red" style="margin:2px;">✕ ${escapeHtml(s.skillName)} (Missing)</span>`).join('')}
        </div>
        <div class="flex gap-2">
          <a href="/pages/skill-gaps.html?employeeId=${r.employeeId}&projectId=${r.projectId}" class="btn btn-outline btn-sm">Skill Gap Report</a>
          ${
            r.eligibilityStatus === 'ELIGIBLE'
              ? `<button type="button" class="btn btn-outline btn-sm m-shortlist" data-emp="${r.employeeId}">Shortlist</button>
                 <button type="button" class="btn btn-success btn-sm m-alloc" data-emp="${r.employeeId}">Request Allocation</button>`
              : ''
          }
        </div>
      </div>
    </div>`
    )
    .join('');

  container.querySelectorAll('.m-pick').forEach((cb) => {
    cb.addEventListener('change', () => {
      const id = Number(cb.value);
      selectedIds = cb.checked ? [...selectedIds, id] : selectedIds.filter((x) => x !== id);
      updateWhatIfBtn();
    });
  });

  const projectId = Number(document.getElementById('m-project').value);
  container.querySelectorAll('.m-shortlist').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await api.post('/allocations', { projectId, employeeId: Number(btn.dataset.emp), allocationPercentage: 100, shortlistOnly: true });
        showToast('Candidate shortlisted! Submit from Staffing Tracker.');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });

  container.querySelectorAll('.m-alloc').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await api.post('/allocations', { projectId, employeeId: Number(btn.dataset.emp), allocationPercentage: 100, shortlistOnly: false });
        showToast('Allocation request submitted for RM approval');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });

  renderIcons();
}

async function loadExisting() {
  const projId = document.getElementById('m-project').value;
  if (!projId) return;
  selectedIds = [];
  updateWhatIfBtn();
  document.getElementById('whatif-banner').classList.add('hidden');
  try {
    const res = await api.get(`/matching/projects/${projId}/results`);
    renderResults(res);
  } catch {
    renderResults([]);
  }
}

(async () => {
  const user = await requireAuth(['ADMIN', 'RESOURCE_MANAGER', 'PROJECT_MANAGER']);
  if (!user) return;
  renderLayout(user, '/pages/matching.html');

  const params = new URLSearchParams(window.location.search);
  const queryProjId = params.get('projectId');

  const pData = await api.get('/projects', { size: 50, mineOnly: user.role === 'PROJECT_MANAGER' ? 'true' : '' });
  const projects = pData.content || [];
  const sel = document.getElementById('m-project');
  projects.forEach((p) => sel.insertAdjacentHTML('beforeend', `<option value="${p.id}">${escapeHtml(p.projectCode)} — ${escapeHtml(p.name)}</option>`));
  if (queryProjId) sel.value = queryProjId;

  sel.addEventListener('change', loadExisting);

  document.getElementById('m-run-btn').addEventListener('click', async () => {
    const btn = document.getElementById('m-run-btn');
    btn.disabled = true;
    selectedIds = [];
    updateWhatIfBtn();
    document.getElementById('whatif-banner').classList.add('hidden');
    try {
      const res = await api.post(`/matching/projects/${sel.value}`);
      renderResults(res);
      showToast(`Evaluated ${res.length} candidates`);
    } catch (err) {
      showToast(err.message || 'Matching failed', 'error');
    } finally {
      btn.disabled = false;
    }
  });

  document.getElementById('m-whatif-btn').addEventListener('click', async () => {
    try {
      const w = await api.post('/simulation/what-if-team', {
        projectId: Number(sel.value),
        employeeIds: selectedIds,
      });
      const banner = document.getElementById('whatif-banner');
      banner.classList.remove('hidden');
      banner.innerHTML = `
        <div class="flex flex-wrap justify-between items-center gap-4">
          <div>
            <div class="text-xs font-semibold" style="color:#a5b4fc;text-transform:uppercase;">What-If Team Allocation Analysis</div>
            <h3 style="margin:4px 0 0;font-size:1.125rem;font-weight:700;">${escapeHtml(w.projectName)} — ${w.teamSize} Selected Members</h3>
          </div>
          <div class="flex gap-4" style="text-align:center;">
            <div><div style="font-size:1.5rem;font-weight:700;color:#34d399;">${w.totalSkillCoveragePercent}%</div><div class="text-xs">Total Skill Coverage</div></div>
            <div><div style="font-size:1.5rem;font-weight:700;color:#fcd34d;">${w.mandatoryCoveragePercent}%</div><div class="text-xs">Mandatory Coverage</div></div>
            <div><div style="font-size:1.5rem;font-weight:700;">${w.averageCompatibilityScore}%</div><div class="text-xs">Avg Compatibility</div></div>
          </div>
        </div>
        <div class="text-xs mt-2" style="color:#e0e7ff;">
          Covered: <strong>${escapeHtml(w.coveredSkills.join(', ') || 'None')}</strong> · Unfilled: <strong style="color:#fcd34d;">${escapeHtml(w.unfilledSkills.join(', ') || 'None')}</strong>
        </div>
      `;
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  await loadExisting();
})();

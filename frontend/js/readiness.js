import { requireAuth } from './auth.js';
import { renderLayout } from './navigation.js';
import { api } from './api.js';
import { escapeHtml, statusBadge, showToast } from './ui.js';

let employees = [];
let projects = [];
let simLevels = {};

function renderSliders() {
  const empId = document.getElementById('sim-emp').value;
  const projId = document.getElementById('sim-proj').value;
  const emp = employees.find((e) => String(e.id) === String(empId));
  const proj = projects.find((p) => String(p.id) === String(projId));
  document.getElementById('sim-result').classList.add('hidden');
  simLevels = {};

  const container = document.getElementById('sim-sliders');
  if (!proj) {
    container.innerHTML = '<div class="empty-state">Select a project.</div>';
    return;
  }

  container.innerHTML = (proj.requirements || [])
    .map((req) => {
      const existing = emp?.skills?.find((s) => s.skillId === req.skillId);
      const cur = existing ? existing.proficiencyLevel : 0;
      simLevels[req.skillId] = cur;
      return `
        <div class="flex justify-between items-center gap-3" style="padding:12px;background:#f8fafc;border:1px solid var(--border-color);border-radius:8px;">
          <div>
            <div class="font-semibold text-sm">${escapeHtml(req.skillName)} ${req.mandatory ? '<span style="color:#dc2626;font-size:0.75rem;">(Mandatory)</span>' : ''}</div>
            <div class="text-xs text-muted">Required: Level ${req.requiredProficiency}/5 · Weight: ${req.importanceWeight}%</div>
          </div>
          <select class="select sim-lvl" data-skill-id="${req.skillId}" style="width:160px;">
            <option value="0" ${cur === 0 ? 'selected' : ''}>0 (Missing)</option>
            ${[1, 2, 3, 4, 5].map((l) => `<option value="${l}" ${cur === l ? 'selected' : ''}>Projected Level ${l}</option>`).join('')}
          </select>
        </div>
      `;
    })
    .join('');

  container.querySelectorAll('.sim-lvl').forEach((sel) => {
    sel.addEventListener('change', () => {
      simLevels[sel.dataset.skillId] = Number(sel.value);
    });
  });
}

(async () => {
  const user = await requireAuth();
  if (!user) return;
  renderLayout(user, '/pages/readiness-simulator.html');

  const pRes = await api.get('/projects', { size: 50 });
  projects = pRes.content || [];
  const projSel = document.getElementById('sim-proj');
  projects.forEach((p) => projSel.insertAdjacentHTML('beforeend', `<option value="${p.id}">${escapeHtml(p.projectCode)} — ${escapeHtml(p.name)}</option>`));

  const empSel = document.getElementById('sim-emp');
  if (user.role === 'EMPLOYEE') {
    const me = await api.get('/employees/me');
    employees = [me];
    empSel.innerHTML = `<option value="${me.id}">${escapeHtml(me.employeeCode)} — ${escapeHtml(me.fullName)}</option>`;
    empSel.disabled = true;
  } else {
    const eRes = await api.get('/employees', { size: 50 });
    employees = eRes.content || [];
    employees.forEach((e) => empSel.insertAdjacentHTML('beforeend', `<option value="${e.id}">${escapeHtml(e.employeeCode)} — ${escapeHtml(e.fullName)}</option>`));
  }

  empSel.addEventListener('change', renderSliders);
  projSel.addEventListener('change', renderSliders);
  renderSliders();

  document.getElementById('sim-run-btn').addEventListener('click', async () => {
    try {
      const simulatedImprovements = Object.entries(simLevels)
        .filter(([, lvl]) => Number(lvl) >= 1)
        .map(([skillId, lvl]) => ({ skillId: Number(skillId), simulatedProficiency: Number(lvl) }));

      const r = await api.post('/simulation/project-readiness', {
        employeeId: Number(empSel.value),
        projectId: Number(projSel.value),
        simulatedImprovements,
      });

      const box = document.getElementById('sim-result');
      box.classList.remove('hidden');
      box.innerHTML = `
        <div class="text-xs font-semibold mb-2" style="color:var(--indigo-700);text-transform:uppercase;">Simulated Readiness Projection (Read-Only)</div>
        <div class="flex flex-wrap items-center gap-4">
          <div style="padding:14px 18px;border:1px solid var(--border-color);border-radius:10px;background:#f8fafc;min-width:170px;">
            <div class="text-xs text-muted">Current Readiness</div>
            <div style="font-size:1.75rem;font-weight:800;">${r.currentScore}%</div>
            ${statusBadge(r.currentClassification)}
          </div>
          <div style="font-size:1.5rem;color:var(--indigo-600);font-weight:700;">→</div>
          <div style="padding:14px 18px;border:1px solid #a7f3d0;border-radius:10px;background:#ecfdf5;min-width:170px;">
            <div class="text-xs font-semibold" style="color:#065f46;">Projected Readiness</div>
            <div style="font-size:1.75rem;font-weight:800;color:#059669;">${r.projectedScore}%</div>
            ${statusBadge(r.projectedClassification)}
          </div>
          <div class="text-sm" style="flex:1;min-width:220px;">${escapeHtml(r.summary)}</div>
        </div>
      `;
    } catch (err) {
      showToast(err.message || 'Simulation failed', 'error');
    }
  });
})();

import { requireAuth } from './auth.js';
import { renderLayout } from './navigation.js';
import { api } from './api.js';
import { escapeHtml, statusBadge, showToast, renderIcons } from './ui.js';

async function runAnalysis() {
  const empId = document.getElementById('sg-emp').value;
  const projId = document.getElementById('sg-proj').value;
  if (!empId || !projId) return;

  const tbody = document.getElementById('sg-tbody');
  tbody.innerHTML = '<tr><td colspan="7" class="loading-state">Analyzing skill gaps...</td></tr>';

  try {
    const report = await api.get(`/skill-gaps/employee/${empId}/project/${projId}`);
    document.getElementById('sg-roadmap-btn').classList.toggle('hidden', report.gapsCount === 0);
    document.getElementById('sg-summary').innerHTML = `
      <span class="font-semibold">${escapeHtml(report.employeeName)} vs ${escapeHtml(report.projectName)}</span>
      <div class="flex gap-4 text-xs">
        <span>Requirements: <strong>${report.totalRequirements}</strong></span>
        <span>Total Gaps: <strong style="color:#b45309">${report.gapsCount}</strong></span>
        <span>Mandatory Gaps: <strong style="color:#dc2626">${report.mandatoryGapsCount}</strong></span>
      </div>
    `;
    tbody.innerHTML = report.gaps
      .map(
        (g) => `<tr>
          <td class="font-semibold text-muted">#${g.priorityRank}</td>
          <td class="font-semibold">${escapeHtml(g.skillName)}</td>
          <td>${g.currentProficiency} / 5</td>
          <td>${g.requiredProficiency} / 5</td>
          <td>${g.importanceWeight}%</td>
          <td>${g.mandatory ? '<span style="color:#dc2626;font-weight:600;">Yes</span>' : 'Optional'}</td>
          <td>${statusBadge(g.gapSeverity)}</td>
        </tr>`
      )
      .join('');
    renderIcons();
  } catch (err) {
    showToast(err.message || 'Failed to analyze skill gaps', 'error');
  }
}

(async () => {
  const user = await requireAuth();
  if (!user) return;
  renderLayout(user, '/pages/skill-gaps.html');

  const params = new URLSearchParams(window.location.search);
  const pRes = await api.get('/projects', { size: 50 });
  const projSel = document.getElementById('sg-proj');
  (pRes.content || []).forEach((p) => projSel.insertAdjacentHTML('beforeend', `<option value="${p.id}">${escapeHtml(p.projectCode)} — ${escapeHtml(p.name)}</option>`));
  if (params.get('projectId')) projSel.value = params.get('projectId');

  const empSel = document.getElementById('sg-emp');
  if (user.role === 'EMPLOYEE') {
    const me = await api.get('/employees/me');
    empSel.innerHTML = `<option value="${me.id}">${escapeHtml(me.employeeCode)} — ${escapeHtml(me.fullName)}</option>`;
    empSel.disabled = true;
  } else {
    const eRes = await api.get('/employees', { size: 50 });
    (eRes.content || []).forEach((e) => empSel.insertAdjacentHTML('beforeend', `<option value="${e.id}">${escapeHtml(e.employeeCode)} — ${escapeHtml(e.fullName)}</option>`));
    if (params.get('employeeId')) empSel.value = params.get('employeeId');
  }

  empSel.addEventListener('change', runAnalysis);
  projSel.addEventListener('change', runAnalysis);

  document.getElementById('sg-roadmap-btn').addEventListener('click', async () => {
    try {
      await api.post('/learning/paths', {
        employeeId: Number(empSel.value),
        targetProjectId: Number(projSel.value),
      });
      showToast('Personalized learning roadmap generated');
      window.location.href = `/pages/learning-paths.html?employeeId=${empSel.value}`;
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  await runAnalysis();
})();

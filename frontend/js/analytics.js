import { requireAuth } from './auth.js';
import { renderLayout } from './navigation.js';
import { api } from './api.js';
import { escapeHtml, statusBadge, showToast } from './ui.js';

let gapsChart = null;
let demandChart = null;

async function loadAnalytics() {
  try {
    const overview = await api.get('/analytics/overview', {
      departmentId: document.getElementById('an-dept').value,
      minExperience: document.getElementById('an-exp').value,
      status: document.getElementById('an-status').value,
    });

    const gaps = overview.mostCommonSkillGaps || [];
    if (gapsChart) gapsChart.destroy();
    gapsChart = new window.Chart(document.getElementById('an-gaps-chart'), {
      type: 'bar',
      data: {
        labels: gaps.map((g) => g.name),
        datasets: [{ label: 'Employees with Gap', data: gaps.map((g) => g.count), backgroundColor: '#d97706', borderRadius: 6 }],
      },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } },
    });

    const demand = (overview.skillDemandAnalysis || []).slice(0, 8);
    if (demandChart) demandChart.destroy();
    demandChart = new window.Chart(document.getElementById('an-demand-chart'), {
      type: 'bar',
      data: {
        labels: demand.map((d) => d.skillName),
        datasets: [
          { label: 'Project Demand', data: demand.map((d) => d.projectDemandCount), backgroundColor: '#4338ca', borderRadius: 4 },
          { label: 'Bench Supply (L3+)', data: demand.map((d) => d.availableBenchSupply), backgroundColor: '#10b981', borderRadius: 4 },
        ],
      },
      options: { responsive: true, maintainAspectRatio: false },
    });

    const matrix = overview.skillDemandAnalysis || [];
    document.getElementById('an-matrix-tbody').innerHTML = matrix.length
      ? matrix
          .map(
            (s) => `<tr>
              <td class="font-semibold">${escapeHtml(s.skillName)}</td>
              <td>${s.projectDemandCount}</td>
              <td>${s.mandatoryCount}</td>
              <td>${s.availableBenchSupply}</td>
              <td class="font-semibold" style="color:#dc2626">${s.shortageGap}</td>
              <td>${statusBadge(s.priorityRecommendation === 'HIGH_TRAINING_PRIORITY' ? 'HIGH_RISK' : s.priorityRecommendation === 'MODERATE_TRAINING_PRIORITY' ? 'ATTENTION' : 'NORMAL')}</td>
            </tr>`
          )
          .join('')
      : '<tr><td colspan="6" class="empty-state">No skill demand data.</td></tr>';
  } catch (err) {
    showToast(err.message || 'Failed to load analytics', 'error');
  }
}

(async () => {
  const user = await requireAuth(['ADMIN', 'RESOURCE_MANAGER', 'PROJECT_MANAGER']);
  if (!user) return;
  renderLayout(user, '/pages/analytics.html');

  const depts = await api.get('/departments');
  const deptSel = document.getElementById('an-dept');
  depts.forEach((d) => deptSel.insertAdjacentHTML('beforeend', `<option value="${d.id}">${escapeHtml(d.name)}</option>`));

  ['an-dept', 'an-exp', 'an-status'].forEach((id) => {
    document.getElementById(id).addEventListener('change', loadAnalytics);
  });

  await loadAnalytics();
})();

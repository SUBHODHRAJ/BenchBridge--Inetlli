import { requireAuth } from './auth.js';
import { renderLayout } from './navigation.js';
import { api } from './api.js';
import { escapeHtml, statusBadge, showToast } from './ui.js';

async function loadBench() {
  const tbody = document.getElementById('bench-tbody');
  tbody.innerHTML = '<tr><td colspan="8" class="loading-state">Loading bench pool...</td></tr>';
  try {
    const [bench, analytics] = await Promise.all([
      api.get('/bench', {
        departmentId: document.getElementById('b-dept').value,
        minExperience: document.getElementById('b-exp').value,
        skillId: document.getElementById('b-skill').value,
        sortBy: document.getElementById('b-sort').value,
      }),
      api.get('/bench/analytics'),
    ]);

    document.getElementById('bench-kpis').innerHTML = `
      <div class="stat-card"><div><div class="stat-label">Total on Bench</div><div class="stat-value">${analytics.totalOnBench}</div></div></div>
      <div class="stat-card"><div><div class="stat-label">Avg Bench Duration</div><div class="stat-value" style="color:#b45309">${analytics.averageBenchDays} days</div></div></div>
      <div class="stat-card"><div><div class="stat-label">High Risk (31-60d)</div><div class="stat-value" style="color:#ea580c">${analytics.riskDistribution?.HIGH_RISK || 0}</div></div></div>
      <div class="stat-card"><div><div class="stat-label">Critical (&gt;60d)</div><div class="stat-value" style="color:#dc2626">${analytics.riskDistribution?.CRITICAL || 0}</div></div></div>
    `;

    tbody.innerHTML = bench.length
      ? bench
          .map(
            (b) => `<tr style="${b.riskLevel === 'CRITICAL' ? 'background:#fef2f2;' : ''}">
              <td>
                <div class="font-semibold">${escapeHtml(b.fullName)}</div>
                <div class="text-xs text-muted">${escapeHtml(b.employeeCode)} · ${escapeHtml(b.designation)}</div>
              </td>
              <td>${escapeHtml(b.departmentName)}</td>
              <td>${b.yearsOfExperience} yrs</td>
              <td class="text-muted">${escapeHtml(b.benchStartDate || '—')}</td>
              <td class="font-semibold">${b.benchDurationDays}d</td>
              <td>${statusBadge(b.riskLevel)}</td>
              <td>${(b.skills || []).slice(0, 3).map((s) => `<span class="chip">${escapeHtml(s.skillName)} (${s.proficiencyLevel})</span>`).join('')}</td>
              <td style="text-align:right;"><a href="/pages/employee-profile.html?id=${b.employeeId}" class="text-xs font-semibold">Inspect</a></td>
            </tr>`
          )
          .join('')
      : '<tr><td colspan="8" class="empty-state">No bench employees match these criteria.</td></tr>';
  } catch (err) {
    showToast(err.message || 'Failed to load bench data', 'error');
  }
}

(async () => {
  const user = await requireAuth(['ADMIN', 'RESOURCE_MANAGER']);
  if (!user) return;
  renderLayout(user, '/pages/bench-management.html');

  const [depts, skills] = await Promise.all([api.get('/departments'), api.get('/skills')]);
  depts.forEach((d) => document.getElementById('b-dept').insertAdjacentHTML('beforeend', `<option value="${d.id}">${escapeHtml(d.name)}</option>`));
  skills.forEach((s) => document.getElementById('b-skill').insertAdjacentHTML('beforeend', `<option value="${s.id}">${escapeHtml(s.name)}</option>`));

  ['b-dept', 'b-exp', 'b-skill', 'b-sort'].forEach((id) => {
    document.getElementById(id).addEventListener('change', loadBench);
  });
  await loadBench();
})();

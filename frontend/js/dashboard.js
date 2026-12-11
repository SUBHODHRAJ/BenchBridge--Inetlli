import { requireAuth } from './auth.js';
import { renderLayout } from './navigation.js';
import { api } from './api.js';
import { escapeHtml, statusBadge, showToast, renderIcons } from './ui.js';

function statCard(label, value, sub, icon, tone) {
  return `
    <div class="stat-card">
      <div>
        <div class="stat-label">${escapeHtml(label)}</div>
        <div class="stat-value">${escapeHtml(value)}</div>
        ${sub ? `<div class="stat-sub">${escapeHtml(sub)}</div>` : ''}
      </div>
      <div class="stat-icon tone-${tone}"><i data-lucide="${icon}"></i></div>
    </div>
  `;
}

async function initRmDashboard(user) {
  renderLayout(user, '/pages/rm-dashboard.html');
  const data = await api.get('/analytics/rm-dashboard');

  document.getElementById('rm-approvals-btn').textContent = `Review Approvals (${data.pendingApprovalCount})`;
  document.getElementById('rm-kpis').innerHTML = [
    statCard('Total Workforce', data.totalWorkforce, null, 'users', 'indigo'),
    statCard('Bench Employees', data.benchEmployees, null, 'clock', 'amber'),
    statCard('Critical Bench Risk', data.criticalBenchRiskCount, '> 60 days on bench', 'alert-triangle', 'red'),
    statCard('Ready for Deployment', data.readyForDeploymentCount, 'Available immediately', 'user-check', 'emerald'),
    statCard('Pending Approvals', data.pendingApprovalCount, 'Awaiting RM decision', 'check-circle-2', 'teal'),
  ].join('');
  renderIcons();

  const durEntries = Object.entries(data.benchDurationDistribution || {});
  new window.Chart(document.getElementById('rm-duration-chart'), {
    type: 'bar',
    data: {
      labels: durEntries.map(([k]) => k),
      datasets: [{ label: 'Employees', data: durEntries.map(([, v]) => v), backgroundColor: '#0d9488', borderRadius: 6 }],
    },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } },
  });

  const depts = data.departmentUtilization || [];
  new window.Chart(document.getElementById('rm-dept-chart'), {
    type: 'bar',
    data: {
      labels: depts.map((d) => d.departmentName),
      datasets: [{ label: 'Utilization %', data: depts.map((d) => d.utilizationPercent), backgroundColor: '#4338ca', borderRadius: 6 }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: { y: { beginAtZero: true, max: 100 } },
      plugins: { legend: { display: false } },
    },
  });

  const shortages = (data.skillShortages || []).slice(0, 6);
  document.getElementById('rm-shortages-body').innerHTML = shortages.length
    ? shortages
        .map(
          (s) => `<tr>
            <td class="font-semibold">${escapeHtml(s.skillName)}</td>
            <td>${s.projectDemandCount}</td>
            <td>${s.availableBenchSupply}</td>
            <td class="font-bold" style="color:#dc2626">${s.shortageGap}</td>
          </tr>`
        )
        .join('')
    : '<tr><td colspan="4" class="empty-state">No skill shortages detected.</td></tr>';

  const demand = (data.upcomingResourceDemand || []).slice(0, 6);
  document.getElementById('rm-demand-body').innerHTML = demand.length
    ? demand
        .map(
          (p) => `<tr>
            <td class="font-semibold">${escapeHtml(p.projectCode)} · ${escapeHtml(p.projectName)}</td>
            <td class="text-muted">${escapeHtml(p.startDate)}</td>
            <td class="font-semibold" style="color:#b45309">${p.openSeats} / ${p.requiredEmployees}</td>
            <td>${statusBadge(p.priority)}</td>
          </tr>`
        )
        .join('')
    : '<tr><td colspan="4" class="empty-state">No upcoming project demand.</td></tr>';
}

async function initPmDashboard(user) {
  renderLayout(user, '/pages/pm-dashboard.html');
  const data = await api.get('/analytics/pm-dashboard');

  document.getElementById('pm-kpis').innerHTML = [
    statCard('Managed Projects', data.managedProjectsCount, null, 'folder-kanban', 'indigo'),
    statCard('Open Positions', data.openStaffingPositions, null, 'users', 'amber'),
    statCard('Awaiting Staffing', data.projectsAwaitingStaffing, null, 'clipboard-list', 'indigo'),
    statCard('Awaiting RM Decision', data.pendingRmDecisionCount, null, 'clock', 'amber'),
    statCard('Staffing Completion', `${data.staffingCompletionPercent}%`, null, 'trending-up', 'emerald'),
  ].join('');
  renderIcons();

  const skills = (data.openTechnicalSkillRequirements || []).slice(0, 8);
  new window.Chart(document.getElementById('pm-skills-chart'), {
    type: 'bar',
    data: {
      labels: skills.map((s) => s.name),
      datasets: [{ label: 'Projects Requiring Skill', data: skills.map((s) => s.count), backgroundColor: '#4338ca', borderRadius: 6 }],
    },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } },
  });

  const matchEntries = Object.entries(data.candidateMatchingDistribution || {}).filter(([, v]) => v > 0);
  new window.Chart(document.getElementById('pm-match-chart'), {
    type: 'doughnut',
    data: {
      labels: matchEntries.map(([k]) => k.replace(/_/g, ' ')),
      datasets: [{ data: matchEntries.map(([, v]) => v), backgroundColor: ['#10b981', '#0d9488', '#f59e0b', '#ef4444', '#6366f1'] }],
    },
    options: { responsive: true, maintainAspectRatio: false },
  });

  const starts = data.upcomingProjectStartDates || [];
  document.getElementById('pm-starts-body').innerHTML = starts.length
    ? starts
        .map(
          (p) => `<tr>
            <td class="font-semibold">${escapeHtml(p.projectCode)} · ${escapeHtml(p.projectName)}</td>
            <td class="text-muted">${escapeHtml(p.startDate)}</td>
            <td class="font-semibold" style="color:#4338ca">${p.openSeats} / ${p.requiredEmployees}</td>
            <td>${statusBadge(p.priority)}</td>
          </tr>`
        )
        .join('')
    : '<tr><td colspan="4" class="empty-state">No managed projects yet.</td></tr>';

  const cov = data.projectSkillCoverage || [];
  document.getElementById('pm-coverage-list').innerHTML = cov.length
    ? cov
        .map(
          (c) => `<div>
            <div class="flex justify-between text-xs mb-2">
              <span class="font-semibold">${escapeHtml(c.projectCode)} — ${escapeHtml(c.projectName)}</span>
              <span class="text-muted">${c.allocatedCount}/${c.requiredEmployees} staffed (${c.completionPercent}%) · ${c.totalRequirements} skills</span>
            </div>
            <div class="progress-track"><div class="progress-fill" style="width:${c.completionPercent}%"></div></div>
          </div>`
        )
        .join('')
    : '<div class="empty-state">No projects found.</div>';
}

(async () => {
  try {
    if (document.getElementById('rm-kpis')) {
      const user = await requireAuth(['ADMIN', 'RESOURCE_MANAGER']);
      if (user) await initRmDashboard(user);
    } else if (document.getElementById('pm-kpis')) {
      const user = await requireAuth(['ADMIN', 'PROJECT_MANAGER']);
      if (user) await initPmDashboard(user);
    }
  } catch (err) {
    showToast(err.message || 'Failed to load dashboard', 'error');
  }
})();

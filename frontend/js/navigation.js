import { logout } from './auth.js';
import { escapeHtml, renderIcons } from './ui.js';

const RM_NAV = [
  { href: '/pages/rm-dashboard.html', label: 'Workforce Command Center', icon: 'layout-dashboard' },
  { href: '/pages/employees.html', label: 'Employee Workforce Directory', icon: 'users' },
  { href: '/pages/bench-management.html', label: 'Bench Intelligence', icon: 'clock' },
  { href: '/pages/matching.html', label: 'Resource Matching & Availability', icon: 'sparkles' },
  { href: '/pages/allocations.html', label: 'Allocation Approval Center', icon: 'check-square' },
  { href: '/pages/learning-paths.html', label: 'Workforce Skill Development', icon: 'book-open' },
  { href: '/pages/analytics.html', label: 'Workforce Planning & Analytics', icon: 'bar-chart-3' },
  { href: '/pages/users-audit.html', label: 'Users, Audit & Compliance', icon: 'shield-check' },
];

const PM_NAV = [
  { href: '/pages/pm-dashboard.html', label: 'Project Command Center', icon: 'layout-dashboard' },
  { href: '/pages/projects.html', label: 'Project Portfolio', icon: 'folder-kanban' },
  { href: '/pages/project-details.html', label: 'Project Requirements', icon: 'list-checks' },
  { href: '/pages/employees.html', label: 'Talent Discovery', icon: 'search' },
  { href: '/pages/matching.html', label: 'Project Matching Studio', icon: 'sparkles' },
  { href: '/pages/allocations.html', label: 'Staffing & Allocation Tracker', icon: 'check-square' },
  { href: '/pages/skill-gaps.html', label: 'Project Skill Gap & Readiness', icon: 'target' },
  { href: '/pages/readiness-simulator.html', label: 'Readiness Simulator', icon: 'sliders' },
  { href: '/pages/analytics.html', label: 'Project Analytics', icon: 'bar-chart-3' },
];

const ADMIN_NAV = [
  { href: '/pages/rm-dashboard.html', label: 'Workforce Command Center', icon: 'layout-dashboard' },
  { href: '/pages/pm-dashboard.html', label: 'Project Command Center', icon: 'folder-kanban' },
  { href: '/pages/employees.html', label: 'Employees', icon: 'users' },
  { href: '/pages/bench-management.html', label: 'Bench Management', icon: 'clock' },
  { href: '/pages/projects.html', label: 'Projects', icon: 'folder-kanban' },
  { href: '/pages/matching.html', label: 'Project Matching', icon: 'sparkles' },
  { href: '/pages/skill-gaps.html', label: 'Skill Gap Analysis', icon: 'target' },
  { href: '/pages/learning-paths.html', label: 'Learning Paths', icon: 'book-open' },
  { href: '/pages/readiness-simulator.html', label: 'Readiness Simulator', icon: 'sliders' },
  { href: '/pages/allocations.html', label: 'Allocations', icon: 'check-square' },
  { href: '/pages/analytics.html', label: 'Analytics', icon: 'bar-chart-3' },
  { href: '/pages/users-audit.html', label: 'Users, Audit & Settings', icon: 'shield-check' },
];

const EMPLOYEE_NAV = [
  { href: '/pages/employee-profile.html', label: 'My Profile & Skills', icon: 'award' },
  { href: '/pages/projects.html', label: 'Open Projects', icon: 'folder-kanban' },
  { href: '/pages/skill-gaps.html', label: 'Skill Gap Analysis', icon: 'target' },
  { href: '/pages/learning-paths.html', label: 'Learning Paths', icon: 'book-open' },
  { href: '/pages/readiness-simulator.html', label: 'Readiness Simulator', icon: 'sliders' },
  { href: '/pages/allocations.html', label: 'My Allocations', icon: 'check-square' },
];

export function renderLayout(user, activePath) {
  const role = user.role;
  const isRm = role === 'RESOURCE_MANAGER';
  const isPm = role === 'PROJECT_MANAGER';

  const navItems =
    role === 'RESOURCE_MANAGER'
      ? RM_NAV
      : role === 'PROJECT_MANAGER'
      ? PM_NAV
      : role === 'ADMIN'
      ? ADMIN_NAV
      : EMPLOYEE_NAV;

  const accentCls = isRm ? 'rm-accent' : '';
  const workspaceTitle = isRm
    ? 'Resource Manager — Workforce Operations Workspace'
    : isPm
    ? 'Project Manager — Project Delivery & Staffing Workspace'
    : 'BenchBridge — Enterprise Workforce Optimization';

  const badgeHtml = isRm
    ? '<span class="workspace-badge rm-accent">Workforce Hub</span>'
    : isPm
    ? '<span class="workspace-badge pm-accent">Project Delivery Hub</span>'
    : '<span class="workspace-badge">Enterprise Platform</span>';

  const sidebarEl = document.getElementById('app-sidebar');
  if (sidebarEl) {
    sidebarEl.innerHTML = `
      <div class="sidebar-brand">
        <div class="brand-icon ${accentCls}"><i data-lucide="briefcase"></i></div>
        <div>
          <div class="brand-title">BenchBridge</div>
          <div class="brand-sub">${isRm ? 'Workforce Command' : isPm ? 'Project Staffing' : 'Workforce Intelligence'}</div>
        </div>
      </div>
      <nav class="sidebar-nav">
        ${navItems
          .map(
            (item) => `
          <a href="${item.href}" class="nav-link ${activePath === item.href ? `active ${accentCls}` : ''}">
            <i data-lucide="${item.icon}"></i>
            <span>${escapeHtml(item.label)}</span>
          </a>`
          )
          .join('')}
      </nav>
      <div class="sidebar-footer">
        <div class="user-name">${escapeHtml(user.fullName)}</div>
        <div class="user-email">${escapeHtml(user.email)}</div>
        <span class="role-pill ${accentCls}">${escapeHtml(role.replace(/_/g, ' '))}</span>
        <button id="logout-btn" type="button" class="btn btn-sidebar">
          <i data-lucide="log-out"></i> Sign Out
        </button>
      </div>
    `;
  }

  const topbarEl = document.getElementById('app-topbar');
  if (topbarEl) {
    topbarEl.innerHTML = `
      <div class="flex items-center gap-3">
        <button id="mobile-menu-toggle" class="mobile-menu-btn" type="button" aria-label="Toggle Menu">
          <i data-lucide="menu"></i>
        </button>
        <h1 class="topbar-title">${escapeHtml(workspaceTitle)}</h1>
      </div>
      ${badgeHtml}
    `;
  }

  document.getElementById('logout-btn')?.addEventListener('click', logout);
  document.getElementById('mobile-menu-toggle')?.addEventListener('click', () => {
    sidebarEl?.classList.toggle('open');
  });

  renderIcons();
}

const BADGE_CLASSES = {
  BENCH: 'badge-amber',
  ALLOCATED: 'badge-green',
  TRAINING: 'badge-indigo',
  NOTICE_PERIOD: 'badge-red',
  UNAVAILABLE: 'badge-slate',

  NORMAL: 'badge-green',
  ATTENTION: 'badge-amber',
  HIGH_RISK: 'badge-orange',
  CRITICAL: 'badge-red',

  EXCELLENT_MATCH: 'badge-green',
  STRONG_MATCH: 'badge-teal',
  PARTIAL_MATCH: 'badge-amber',
  LOW_MATCH: 'badge-slate',
  NOT_ELIGIBLE: 'badge-red',
  ELIGIBLE: 'badge-green',

  OPEN: 'badge-indigo',
  STAFFING: 'badge-amber',
  ACTIVE: 'badge-green',
  PLANNING: 'badge-slate',
  COMPLETED: 'badge-green',
  CANCELLED: 'badge-red',
  PENDING_APPROVAL: 'badge-amber',
  APPROVED: 'badge-green',
  REJECTED: 'badge-red',
  SHORTLISTED: 'badge-indigo',

  NONE: 'badge-green',
  LOW: 'badge-slate',
  MEDIUM: 'badge-amber',
  HIGH: 'badge-orange',
  NOT_STARTED: 'badge-slate',
  IN_PROGRESS: 'badge-indigo',
};

export function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function statusBadge(value) {
  const label = escapeHtml((value || '').replace(/_/g, ' '));
  const cls = BADGE_CLASSES[value] || 'badge-slate';
  return `<span class="badge ${cls}">${label}</span>`;
}

export function showToast(message, type = 'success') {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    container.className = 'toast-container';
    document.body.appendChild(container);
  }
  const el = document.createElement('div');
  el.className = `toast ${type === 'error' ? 'toast-error' : 'toast-success'}`;
  el.innerHTML = `<span>${escapeHtml(message)}</span>`;
  container.appendChild(el);
  setTimeout(() => el.remove(), 4000);
}

export function openModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.remove('hidden');
}

export function closeModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.add('hidden');
}

export function renderIcons() {
  if (window.lucide && typeof window.lucide.createIcons === 'function') {
    window.lucide.createIcons();
  }
}

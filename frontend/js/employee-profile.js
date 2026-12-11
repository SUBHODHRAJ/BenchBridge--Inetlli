import { requireAuth } from './auth.js';
import { renderLayout } from './navigation.js';
import { api } from './api.js';
import { escapeHtml, statusBadge, showToast, renderIcons } from './ui.js';

let currentUser = null;
let employee = null;
let allSkills = [];

async function loadProfile() {
  const params = new URLSearchParams(window.location.search);
  const id = params.get('id');

  employee = id ? await api.get(`/employees/${id}`) : await api.get('/employees/me');
  const [skillsRes, history] = await Promise.all([
    api.get('/skills'),
    api.get(`/bench/${employee.id}/history`),
  ]);
  allSkills = skillsRes;

  const canEdit =
    currentUser.role === 'ADMIN' ||
    currentUser.role === 'RESOURCE_MANAGER' ||
    currentUser.email === employee.email;
  const canVerify = currentUser.role === 'ADMIN' || currentUser.role === 'RESOURCE_MANAGER';

  document.getElementById('profile-header').innerHTML = `
    <div class="flex flex-wrap justify-between gap-4">
      <div>
        <div class="flex items-center gap-3">
          <h2 style="margin:0;font-size:1.5rem;font-weight:700;">${escapeHtml(employee.fullName)}</h2>
          ${statusBadge(employee.allocationStatus)}
        </div>
        <p class="text-sm text-muted mt-1">${escapeHtml(employee.employeeCode)} · ${escapeHtml(employee.designation)} · ${escapeHtml(employee.departmentName)}</p>
        <div class="flex flex-wrap gap-4 text-xs text-muted mt-2">
          <span>Experience: <strong>${employee.yearsOfExperience} yrs</strong></span>
          <span>Bench Duration: <strong>${employee.benchDurationDays} days</strong></span>
          <span>Available: <strong>${escapeHtml(employee.availabilityDate || 'Immediate')}</strong></span>
          <span>Location: <strong>${escapeHtml(employee.location || 'N/A')}</strong></span>
        </div>
      </div>
      <div class="text-xs text-muted">
        <div>Preferred Domains: <strong>${escapeHtml(employee.preferredDomains || 'Any')}</strong></div>
        <div class="mt-1">Preferred Project Type: <strong>${escapeHtml(employee.preferredProjectType || 'Any')}</strong></div>
      </div>
    </div>
  `;

  const addForm = document.getElementById('add-skill-form');
  const actionsTh = document.getElementById('skill-actions-th');
  if (canEdit) {
    addForm.classList.remove('hidden');
    actionsTh.classList.remove('hidden');
    const existing = new Set((employee.skills || []).map((s) => s.skillId));
    const sel = document.getElementById('skill-select');
    sel.innerHTML = '<option value="">Select Skill...</option>';
    allSkills
      .filter((s) => !existing.has(s.id))
      .forEach((s) => sel.insertAdjacentHTML('beforeend', `<option value="${s.id}">${escapeHtml(s.name)} (${escapeHtml(s.category)})</option>`));
  } else {
    addForm.classList.add('hidden');
    actionsTh.classList.add('hidden');
  }

  const tbody = document.getElementById('skills-tbody');
  const skills = employee.skills || [];
  tbody.innerHTML = skills.length
    ? skills
        .map(
          (sk) => `<tr>
            <td class="font-semibold">${escapeHtml(sk.skillName)}</td>
            <td class="text-muted">${escapeHtml(sk.category)}</td>
            <td>${
              canEdit
                ? `<select class="select prof-edit" data-skill-id="${sk.skillId}" data-exp="${sk.yearsOfExperience}" data-cert="${escapeHtml(sk.certification || '')}" style="width:95px;padding:4px 8px;">
                    ${[1, 2, 3, 4, 5].map((l) => `<option value="${l}" ${l === sk.proficiencyLevel ? 'selected' : ''}>${l} / 5</option>`).join('')}
                  </select>`
                : `${sk.proficiencyLevel}/5 (${escapeHtml(sk.proficiencyLabel)})`
            }</td>
            <td>${sk.yearsOfExperience} yrs</td>
            <td>${escapeHtml(sk.certification || '—')}</td>
            <td>${
              sk.reassessmentRequested
                ? '<span class="badge badge-amber">Reassessment Requested</span>'
                : '<span class="badge badge-green">Verified</span>'
            }</td>
            ${
              canEdit
                ? `<td style="text-align:right;">
                    ${
                      sk.reassessmentRequested && canVerify
                        ? `<button type="button" class="btn btn-success btn-sm verify-btn" data-skill-id="${sk.skillId}" data-next="${Math.min(5, sk.proficiencyLevel + 1)}">Verify +1</button>`
                        : ''
                    }
                    <button type="button" class="btn btn-outline btn-sm remove-btn" data-skill-id="${sk.skillId}" style="color:#dc2626;">Remove</button>
                  </td>`
                : ''
            }
          </tr>`
        )
        .join('')
    : `<tr><td colspan="${canEdit ? 7 : 6}" class="empty-state">No skills registered yet.</td></tr>`;

  document.querySelectorAll('.prof-edit').forEach((sel) => {
    sel.addEventListener('change', async () => {
      try {
        await api.put(`/employees/${employee.id}/skills/${sel.dataset.skillId}`, {
          skillId: Number(sel.dataset.skillId),
          proficiencyLevel: Number(sel.value),
          yearsOfExperience: Number(sel.dataset.exp),
          certification: sel.dataset.cert || null,
        });
        showToast('Skill proficiency updated');
        loadProfile();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });

  document.querySelectorAll('.verify-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await api.post(`/employees/${employee.id}/skills/${btn.dataset.skillId}/verify`, {
          proficiencyLevel: Number(btn.dataset.next),
        });
        showToast('Skill reassessment verified');
        loadProfile();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });

  document.querySelectorAll('.remove-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await api.delete(`/employees/${employee.id}/skills/${btn.dataset.skillId}`);
        showToast('Skill removed');
        loadProfile();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });

  document.getElementById('bench-history-list').innerHTML = history.length
    ? history
        .map(
          (h) => `<div style="padding:10px 12px;border:1px solid var(--border-color);border-radius:8px;background:#f8fafc;margin-bottom:8px;" class="flex justify-between text-xs">
            <div><strong>${escapeHtml(h.statusFrom || 'START')} → ${escapeHtml(h.statusTo)}</strong> <span class="text-muted">${escapeHtml(h.notes)}</span></div>
            <div class="text-muted">${escapeHtml(h.startDate)} ${h.durationDays > 0 ? `(${h.durationDays} days)` : ''}</div>
          </div>`
        )
        .join('')
    : '<div class="empty-state">No bench transitions recorded yet.</div>';

  renderIcons();
}

(async () => {
  currentUser = await requireAuth();
  if (!currentUser) return;
  renderLayout(currentUser, '/pages/employee-profile.html');

  document.getElementById('add-skill-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api.post(`/employees/${employee.id}/skills`, {
        skillId: Number(document.getElementById('skill-select').value),
        proficiencyLevel: Number(document.getElementById('skill-prof').value),
        yearsOfExperience: Number(document.getElementById('skill-exp').value),
        certification: document.getElementById('skill-cert').value.trim() || null,
      });
      showToast('Skill added to profile');
      document.getElementById('skill-cert').value = '';
      loadProfile();
    } catch (err) {
      showToast(err.message || 'Could not add skill', 'error');
    }
  });

  await loadProfile();
})();

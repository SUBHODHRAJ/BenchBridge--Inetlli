import { requireAuth } from './auth.js';
import { renderLayout } from './navigation.js';
import { api } from './api.js';
import { escapeHtml, statusBadge, showToast, openModal, closeModal } from './ui.js';

let currentPage = 0;
let totalPages = 0;

async function loadEmployees() {
  const tbody = document.getElementById('employees-tbody');
  tbody.innerHTML = '<tr><td colspan="6" class="loading-state">Loading employees...</td></tr>';

  const skillId = document.getElementById('filter-skill').value;
  const minProf = document.getElementById('filter-prof').value;

  try {
    const data = await api.get('/employees', {
      page: currentPage,
      size: 12,
      search: document.getElementById('filter-search').value.trim(),
      status: document.getElementById('filter-status').value,
      departmentId: document.getElementById('filter-dept').value,
      skillId,
      minProficiency: skillId ? minProf : '',
    });

    const list = data.content || [];
    totalPages = data.totalPages || 0;

    if (!list.length) {
      tbody.innerHTML = '<tr><td colspan="6" class="empty-state">No employees match your filters.</td></tr>';
    } else {
      tbody.innerHTML = list
        .map(
          (emp) => `<tr>
            <td>
              <div class="font-semibold">${escapeHtml(emp.fullName)}</div>
              <div class="text-xs text-muted">${escapeHtml(emp.employeeCode)} · ${escapeHtml(emp.designation)}</div>
            </td>
            <td>${escapeHtml(emp.departmentName)}</td>
            <td>${emp.yearsOfExperience} yrs</td>
            <td>${statusBadge(emp.allocationStatus)}</td>
            <td>${(emp.skills || [])
              .slice(0, 4)
              .map((s) => `<span class="chip">${escapeHtml(s.skillName)} (${s.proficiencyLevel}/5)</span>`)
              .join('')}</td>
            <td style="text-align:right;">
              <a href="/pages/employee-profile.html?id=${emp.id}" class="text-xs font-semibold">View Profile</a>
            </td>
          </tr>`
        )
        .join('');
    }

    const pagBar = document.getElementById('pagination-bar');
    if (totalPages > 1) {
      pagBar.classList.remove('hidden');
      document.getElementById('page-info').textContent = `Page ${currentPage + 1} of ${totalPages}`;
      document.getElementById('prev-page-btn').disabled = currentPage === 0;
      document.getElementById('next-page-btn').disabled = currentPage + 1 >= totalPages;
    } else {
      pagBar.classList.add('hidden');
    }
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="6" class="empty-state">${escapeHtml(err.message)}</td></tr>`;
  }
}

(async () => {
  const user = await requireAuth(['ADMIN', 'RESOURCE_MANAGER', 'PROJECT_MANAGER']);
  if (!user) return;
  renderLayout(user, '/pages/employees.html');

  const isPm = user.role === 'PROJECT_MANAGER';
  if (isPm) {
    document.getElementById('emp-page-title').textContent = 'Talent Discovery';
    document.getElementById('emp-page-sub').textContent = 'Search available talent and inspect read-only skill profiles';
  } else {
    document.getElementById('add-emp-btn').classList.remove('hidden');
  }

  const [depts, skills] = await Promise.all([api.get('/departments'), api.get('/skills')]);
  const deptSel = document.getElementById('filter-dept');
  const newDeptSel = document.getElementById('new-dept');
  depts.forEach((d) => {
    deptSel.insertAdjacentHTML('beforeend', `<option value="${d.id}">${escapeHtml(d.name)}</option>`);
    newDeptSel.insertAdjacentHTML('beforeend', `<option value="${d.id}">${escapeHtml(d.name)}</option>`);
  });

  const skillSel = document.getElementById('filter-skill');
  skills.forEach((s) => {
    skillSel.insertAdjacentHTML('beforeend', `<option value="${s.id}">${escapeHtml(s.name)}</option>`);
  });

  ['filter-search', 'filter-status', 'filter-dept', 'filter-skill', 'filter-prof'].forEach((id) => {
    document.getElementById(id).addEventListener('change', () => {
      if (id === 'filter-skill') {
        document.getElementById('filter-prof').disabled = !skillSel.value;
      }
      currentPage = 0;
      loadEmployees();
    });
  });

  document.getElementById('filter-search').addEventListener('input', () => {
    currentPage = 0;
    loadEmployees();
  });

  document.getElementById('prev-page-btn').addEventListener('click', () => {
    if (currentPage > 0) {
      currentPage--;
      loadEmployees();
    }
  });

  document.getElementById('next-page-btn').addEventListener('click', () => {
    if (currentPage + 1 < totalPages) {
      currentPage++;
      loadEmployees();
    }
  });

  document.getElementById('add-emp-btn').addEventListener('click', () => openModal('emp-modal'));
  document.getElementById('close-emp-modal').addEventListener('click', () => closeModal('emp-modal'));
  document.getElementById('cancel-emp-modal').addEventListener('click', () => closeModal('emp-modal'));

  document.getElementById('create-emp-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api.post('/employees', {
        employeeCode: document.getElementById('new-code').value.trim(),
        fullName: document.getElementById('new-name').value.trim(),
        email: document.getElementById('new-email').value.trim(),
        departmentId: Number(document.getElementById('new-dept').value),
        designation: document.getElementById('new-desig').value.trim(),
        yearsOfExperience: Number(document.getElementById('new-exp').value),
        allocationStatus: document.getElementById('new-status').value,
        location: document.getElementById('new-loc').value.trim(),
      });
      showToast('Employee created successfully');
      closeModal('emp-modal');
      e.target.reset();
      loadEmployees();
    } catch (err) {
      showToast(err.message || 'Failed to create employee', 'error');
    }
  });

  await loadEmployees();
})();

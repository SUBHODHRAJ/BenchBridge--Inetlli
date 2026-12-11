import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import StatusBadge from '../components/StatusBadge';
import { Search, Plus, X, ChevronLeft, ChevronRight } from 'lucide-react';

export default function EmployeesPage() {
  const { hasRole } = useAuth();
  const { addToast } = useToast();
  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [skills, setSkills] = useState([]);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [filters, setFilters] = useState({ search: '', status: '', departmentId: '', skillId: '', minProficiency: '' });
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({
    employeeCode: '', fullName: '', email: '', departmentId: '', designation: '',
    yearsOfExperience: '3.0', allocationStatus: 'BENCH', location: 'Remote',
  });

  const loadMeta = useCallback(async () => {
    const [dRes, sRes] = await Promise.all([api.get('/departments'), api.get('/skills')]);
    setDepartments(dRes.data);
    setSkills(sRes.data);
  }, []);

  const loadEmployees = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, size: 12 };
      if (filters.search) params.search = filters.search;
      if (filters.status) params.status = filters.status;
      if (filters.departmentId) params.departmentId = filters.departmentId;
      if (filters.skillId) params.skillId = filters.skillId;
      if (filters.minProficiency && filters.skillId) params.minProficiency = filters.minProficiency;

      const res = await api.get('/employees', { params });
      setEmployees(res.data.content || []);
      setTotalPages(res.data.totalPages || 0);
    } catch {
      addToast('Failed to load employees', 'error');
    } finally {
      setLoading(false);
    }
  }, [page, filters, addToast]);

  useEffect(() => { loadMeta(); }, [loadMeta]);
  useEffect(() => { loadEmployees(); }, [loadEmployees]);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await api.post('/employees', {
        ...form,
        departmentId: Number(form.departmentId),
        yearsOfExperience: Number(form.yearsOfExperience),
      });
      addToast('Employee created successfully');
      setShowModal(false);
      setForm({ employeeCode: '', fullName: '', email: '', departmentId: '', designation: '', yearsOfExperience: '3.0', allocationStatus: 'BENCH', location: 'Remote' });
      loadEmployees();
    } catch (err) {
      addToast(err.response?.data?.message || 'Failed to create employee', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Employee Directory</h2>
          <p className="text-sm text-slate-500">Search workforce profiles, skill matrices, and availability</p>
        </div>
        {hasRole('ADMIN', 'RESOURCE_MANAGER') && (
          <button
            onClick={() => setShowModal(true)}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-700 text-white text-sm font-semibold rounded-lg hover:bg-indigo-800"
          >
            <Plus className="w-4 h-4" /> Add Employee
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 grid grid-cols-1 md:grid-cols-5 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search name, code, role..."
            value={filters.search}
            onChange={(e) => { setPage(0); setFilters({ ...filters, search: e.target.value }); }}
            className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
        </div>
        <select
          value={filters.status}
          onChange={(e) => { setPage(0); setFilters({ ...filters, status: e.target.value }); }}
          className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
        >
          <option value="">All Statuses</option>
          <option value="BENCH">BENCH</option>
          <option value="ALLOCATED">ALLOCATED</option>
          <option value="TRAINING">TRAINING</option>
          <option value="NOTICE_PERIOD">NOTICE PERIOD</option>
          <option value="UNAVAILABLE">UNAVAILABLE</option>
        </select>
        <select
          value={filters.departmentId}
          onChange={(e) => { setPage(0); setFilters({ ...filters, departmentId: e.target.value }); }}
          className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
        >
          <option value="">All Departments</option>
          {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
        <select
          value={filters.skillId}
          onChange={(e) => { setPage(0); setFilters({ ...filters, skillId: e.target.value }); }}
          className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
        >
          <option value="">Filter by Skill</option>
          {skills.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <select
          value={filters.minProficiency}
          disabled={!filters.skillId}
          onChange={(e) => { setPage(0); setFilters({ ...filters, minProficiency: e.target.value }); }}
          className="px-3 py-2 border border-slate-300 rounded-lg text-sm disabled:bg-slate-100"
        >
          <option value="">Min Proficiency</option>
          {[1, 2, 3, 4, 5].map((lvl) => <option key={lvl} value={lvl}>Level {lvl}+</option>)}
        </select>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Employee</th>
                <th className="px-4 py-3">Department</th>
                <th className="px-4 py-3">Exp</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Top Skills</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-500">Loading...</td></tr>
              ) : employees.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-500">No employees match your filters.</td></tr>
              ) : (
                employees.map((emp) => (
                  <tr key={emp.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{emp.fullName}</div>
                      <div className="text-xs text-slate-500">{emp.employeeCode} · {emp.designation}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{emp.departmentName}</td>
                    <td className="px-4 py-3 text-slate-700">{emp.yearsOfExperience} yrs</td>
                    <td className="px-4 py-3"><StatusBadge value={emp.allocationStatus} /></td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {(emp.skills || []).slice(0, 4).map((sk) => (
                          <span key={sk.id} className="px-2 py-0.5 text-xs rounded bg-slate-100 text-slate-700 border border-slate-200">
                            {sk.skillName} ({sk.proficiencyLevel}/5)
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link to={`/employees/${emp.id}`} className="text-indigo-700 font-semibold hover:underline text-xs">
                        View Profile
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="px-4 py-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
            <span>Page {page + 1} of {totalPages}</span>
            <div className="flex gap-2">
              <button disabled={page === 0} onClick={() => setPage(page - 1)} className="p-1.5 rounded border border-slate-300 disabled:opacity-40">
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button disabled={page + 1 >= totalPages} onClick={() => setPage(page + 1)} className="p-1.5 rounded border border-slate-300 disabled:opacity-40">
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-lg w-full p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-900">Add New Employee</h3>
              <button onClick={() => setShowModal(false)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <form onSubmit={handleCreate} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <input required placeholder="Code (e.g. EMP-016)" value={form.employeeCode} onChange={(e) => setForm({ ...form, employeeCode: e.target.value })} className="px-3 py-2 border rounded-lg text-sm" />
                <input required placeholder="Full Name" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="px-3 py-2 border rounded-lg text-sm" />
              </div>
              <input required type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm" />
              <div className="grid grid-cols-2 gap-3">
                <select required value={form.departmentId} onChange={(e) => setForm({ ...form, departmentId: e.target.value })} className="px-3 py-2 border rounded-lg text-sm">
                  <option value="">Select Department</option>
                  {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
                <input required placeholder="Designation" value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} className="px-3 py-2 border rounded-lg text-sm" />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <input required type="number" step="0.5" min="0" placeholder="Years Exp" value={form.yearsOfExperience} onChange={(e) => setForm({ ...form, yearsOfExperience: e.target.value })} className="px-3 py-2 border rounded-lg text-sm" />
                <select value={form.allocationStatus} onChange={(e) => setForm({ ...form, allocationStatus: e.target.value })} className="px-3 py-2 border rounded-lg text-sm">
                  <option value="BENCH">BENCH</option>
                  <option value="TRAINING">TRAINING</option>
                  <option value="ALLOCATED">ALLOCATED</option>
                </select>
                <input placeholder="Location" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className="px-3 py-2 border rounded-lg text-sm" />
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 text-sm border rounded-lg">Cancel</button>
                <button type="submit" className="px-4 py-2 text-sm bg-indigo-700 text-white font-semibold rounded-lg hover:bg-indigo-800">Create Employee</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

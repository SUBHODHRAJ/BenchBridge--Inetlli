import { useEffect, useState, useCallback } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import StatusBadge from '../components/StatusBadge';
import { ShieldCheck, Plus } from 'lucide-react';

export default function AdminUsersAuditPage() {
  const { hasRole } = useAuth();
  const { addToast } = useToast();
  const isAdmin = hasRole('ADMIN');

  const [users, setUsers] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [skills, setSkills] = useState([]);
  const [userForm, setUserForm] = useState({ email: '', fullName: '', password: '', role: 'RESOURCE_MANAGER' });
  const [deptForm, setDeptForm] = useState({ name: '', code: '', description: '' });
  const [skillForm, setSkillForm] = useState({ name: '', category: 'Backend', description: '' });

  const loadData = useCallback(async () => {
    try {
      const requests = [
        api.get('/audit-logs', { params: { size: 30 } }),
        api.get('/departments'),
        api.get('/skills'),
      ];
      if (isAdmin) requests.push(api.get('/users'));
      const results = await Promise.all(requests);
      setAuditLogs(results[0].data.content || []);
      setDepartments(results[1].data);
      setSkills(results[2].data);
      if (isAdmin) setUsers(results[3].data);
    } catch {
      addToast('Failed to load admin/audit data', 'error');
    }
  }, [isAdmin, addToast]);

  useEffect(() => { loadData(); }, [loadData]);

  const handleCreateUser = async (e) => {
    e.preventDefault();
    try {
      await api.post('/users', userForm);
      addToast('User account created');
      setUserForm({ email: '', fullName: '', password: '', role: 'RESOURCE_MANAGER' });
      loadData();
    } catch (err) {
      addToast(err.response?.data?.message || 'Failed to create user', 'error');
    }
  };

  const toggleUserActive = async (u) => {
    try {
      await api.put(`/users/${u.id}/status`, { active: !u.active, role: u.role });
      addToast(`User ${u.active ? 'deactivated' : 'activated'}`);
      loadData();
    } catch {
      addToast('Failed to update user status', 'error');
    }
  };

  const handleCreateDept = async (e) => {
    e.preventDefault();
    try {
      await api.post('/departments', deptForm);
      addToast('Department created');
      setDeptForm({ name: '', code: '', description: '' });
      loadData();
    } catch (err) {
      addToast(err.response?.data?.message || 'Failed to create department', 'error');
    }
  };

  const handleCreateSkill = async (e) => {
    e.preventDefault();
    try {
      await api.post('/skills', skillForm);
      addToast('Skill added to catalog');
      setSkillForm({ name: '', category: 'Backend', description: '' });
      loadData();
    } catch (err) {
      addToast(err.response?.data?.message || 'Failed to create skill', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Administration &amp; Audit History</h2>
        <p className="text-sm text-slate-500">Manage user accounts, departments, skill catalog, and compliance audit logs</p>
      </div>

      {isAdmin && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* User Management */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <h3 className="font-semibold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-indigo-700" /> User Accounts
            </h3>
            <form onSubmit={handleCreateUser} className="grid grid-cols-2 gap-2">
              <input required placeholder="Full Name" value={userForm.fullName} onChange={(e) => setUserForm({ ...userForm, fullName: e.target.value })} className="px-3 py-1.5 border rounded text-xs" />
              <input required type="email" placeholder="Email" value={userForm.email} onChange={(e) => setUserForm({ ...userForm, email: e.target.value })} className="px-3 py-1.5 border rounded text-xs" />
              <input required type="password" minLength={6} placeholder="Password" value={userForm.password} onChange={(e) => setUserForm({ ...userForm, password: e.target.value })} className="px-3 py-1.5 border rounded text-xs" />
              <div className="flex gap-2">
                <select value={userForm.role} onChange={(e) => setUserForm({ ...userForm, role: e.target.value })} className="flex-1 px-2 py-1.5 border rounded text-xs">
                  <option value="ADMIN">ADMIN</option>
                  <option value="RESOURCE_MANAGER">RESOURCE_MANAGER</option>
                  <option value="PROJECT_MANAGER">PROJECT_MANAGER</option>
                  <option value="EMPLOYEE">EMPLOYEE</option>
                </select>
                <button type="submit" className="px-3 py-1.5 bg-indigo-700 text-white rounded text-xs font-semibold">Add</button>
              </div>
            </form>
            <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 text-xs">
              {users.map((u) => (
                <div key={u.id} className="py-2 flex items-center justify-between">
                  <div>
                    <div className="font-semibold text-slate-900">{u.fullName}</div>
                    <div className="text-slate-500">{u.email} · {u.role}</div>
                  </div>
                  <button
                    onClick={() => toggleUserActive(u)}
                    className={`px-2 py-1 rounded font-semibold ${u.active ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}
                  >
                    {u.active ? 'Active' : 'Inactive'}
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Departments & Skills */}
          <div className="space-y-6">
            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
              <h3 className="font-semibold text-slate-900">Departments ({departments.length})</h3>
              <form onSubmit={handleCreateDept} className="flex gap-2">
                <input required placeholder="Code" value={deptForm.code} onChange={(e) => setDeptForm({ ...deptForm, code: e.target.value })} className="w-24 px-2 py-1.5 border rounded text-xs" />
                <input required placeholder="Department Name" value={deptForm.name} onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })} className="flex-1 px-2 py-1.5 border rounded text-xs" />
                <button type="submit" className="px-3 py-1.5 bg-indigo-700 text-white rounded text-xs font-semibold flex items-center gap-1"><Plus className="w-3.5 h-3.5" /> Add</button>
              </form>
              <div className="flex flex-wrap gap-1.5">
                {departments.map((d) => (
                  <span key={d.id} className="px-2.5 py-1 bg-slate-100 border rounded text-xs font-medium">{d.code} — {d.name}</span>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
              <h3 className="font-semibold text-slate-900">Skill Catalog ({skills.length})</h3>
              <form onSubmit={handleCreateSkill} className="flex gap-2">
                <input required placeholder="Skill Name" value={skillForm.name} onChange={(e) => setSkillForm({ ...skillForm, name: e.target.value })} className="flex-1 px-2 py-1.5 border rounded text-xs" />
                <input required placeholder="Category" value={skillForm.category} onChange={(e) => setSkillForm({ ...skillForm, category: e.target.value })} className="w-32 px-2 py-1.5 border rounded text-xs" />
                <button type="submit" className="px-3 py-1.5 bg-indigo-700 text-white rounded text-xs font-semibold flex items-center gap-1"><Plus className="w-3.5 h-3.5" /> Add</button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Audit Logs */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="p-5 border-b border-slate-200">
          <h3 className="font-semibold text-slate-900">Recent Audit History</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Timestamp</th>
                <th className="px-4 py-2.5">Actor</th>
                <th className="px-4 py-2.5">Action</th>
                <th className="px-4 py-2.5">Entity</th>
                <th className="px-4 py-2.5">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {auditLogs.map((log) => (
                <tr key={log.id}>
                  <td className="px-4 py-2.5 text-slate-500 whitespace-nowrap">{new Date(log.createdAt).toLocaleString()}</td>
                  <td className="px-4 py-2.5 font-medium text-slate-800">{log.actorEmail} ({log.actorRole})</td>
                  <td className="px-4 py-2.5"><StatusBadge value={log.action} /></td>
                  <td className="px-4 py-2.5 text-slate-600">{log.entityType} #{log.entityId}</td>
                  <td className="px-4 py-2.5 text-slate-700">{log.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

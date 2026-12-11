import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import StatusBadge from '../components/StatusBadge';
import { Plus, X, Trash2, Sparkles, Search } from 'lucide-react';

export default function ProjectsPage() {
  const { user, hasRole } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();
  const isPm = user?.role === 'PROJECT_MANAGER';
  const isRm = user?.role === 'RESOURCE_MANAGER';

  const [projects, setProjects] = useState([]);
  const [skills, setSkills] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);

  const [form, setForm] = useState({
    projectCode: '',
    name: '',
    clientName: '',
    description: '',
    technologyDomain: 'Java Backend Development',
    startDate: new Date().toISOString().slice(0, 10),
    expectedEndDate: '',
    status: 'OPEN',
    requiredEmployees: 2,
    minExperienceYears: '3.0',
    locationMode: 'HYBRID',
    priority: 'HIGH',
    requirements: [
      { skillId: '', requiredProficiency: 4, importanceWeight: 50, mandatory: true, minYearsExperience: '2.0' },
      { skillId: '', requiredProficiency: 3, importanceWeight: 50, mandatory: false, minYearsExperience: '1.0' },
    ],
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = { size: 50 };
      if (isPm) params.mineOnly = true;
      if (search) params.search = search;
      if (statusFilter) params.status = statusFilter;
      const [pRes, sRes] = await Promise.all([api.get('/projects', { params }), api.get('/skills')]);
      setProjects(pRes.data.content || []);
      setSkills(sRes.data);
    } catch {
      addToast('Failed to load projects', 'error');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, isPm, addToast]);

  useEffect(() => { loadData(); }, [loadData]);

  const totalWeight = form.requirements.reduce((sum, r) => sum + Number(r.importanceWeight || 0), 0);

  const addReqRow = () => {
    setForm({
      ...form,
      requirements: [...form.requirements, { skillId: '', requiredProficiency: 3, importanceWeight: 0, mandatory: false, minYearsExperience: '1.0' }],
    });
  };

  const removeReqRow = (idx) => {
    setForm({ ...form, requirements: form.requirements.filter((_, i) => i !== idx) });
  };

  const updateReqRow = (idx, field, val) => {
    const next = [...form.requirements];
    next[idx] = { ...next[idx], [field]: val };
    setForm({ ...form, requirements: next });
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (totalWeight !== 100) {
      addToast(`Skill weights must total 100% (currently ${totalWeight}%)`, 'error');
      return;
    }
    try {
      await api.post('/projects', {
        ...form,
        requiredEmployees: Number(form.requiredEmployees),
        minExperienceYears: Number(form.minExperienceYears),
        expectedEndDate: form.expectedEndDate || null,
        requirements: form.requirements.map((r) => ({
          skillId: Number(r.skillId),
          requiredProficiency: Number(r.requiredProficiency),
          importanceWeight: Number(r.importanceWeight),
          mandatory: Boolean(r.mandatory),
          minYearsExperience: Number(r.minYearsExperience),
        })),
      });
      addToast('Project created successfully');
      setShowModal(false);
      loadData();
    } catch (err) {
      addToast(err.response?.data?.message || 'Failed to create project', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">
            {isPm ? 'Project Portfolio' : isRm ? 'Project Staffing Demand' : 'Projects & Staffing Demand'}
          </h2>
          <p className="text-sm text-slate-500">
            {isPm ? 'Create and manage your authorized projects and skill requirements' : 'Review project skill requirements and staffing demand'}
          </p>
        </div>
        {hasRole('ADMIN', 'PROJECT_MANAGER') && (
          <button
            onClick={() => setShowModal(true)}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-700 text-white text-sm font-semibold rounded-lg hover:bg-indigo-800"
          >
            <Plus className="w-4 h-4" /> Create Project
          </button>
        )}
      </div>

      <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search project name, client, code..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3 py-2 border border-slate-300 rounded-lg text-sm">
          <option value="">All Statuses</option>
          <option value="PLANNING">PLANNING</option>
          <option value="OPEN">OPEN</option>
          <option value="STAFFING">STAFFING</option>
          <option value="ACTIVE">ACTIVE</option>
          <option value="COMPLETED">COMPLETED</option>
        </select>
      </div>

      {loading ? (
        <div className="py-10 text-center text-sm text-slate-500">Loading projects...</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {projects.map((p) => (
            <div key={p.id} className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col justify-between space-y-4">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-indigo-700">{p.projectCode} · {p.clientName}</div>
                    <h3 className="text-lg font-bold text-slate-900 mt-0.5">{p.name}</h3>
                  </div>
                  <StatusBadge value={p.status} />
                </div>
                <p className="text-sm text-slate-600 mt-2">{p.description}</p>
                <div className="mt-3 flex flex-wrap gap-3 text-xs text-slate-500">
                  <span>Domain: <strong className="text-slate-800">{p.technologyDomain}</strong></span>
                  <span>Start: <strong className="text-slate-800">{p.startDate}</strong></span>
                  <span>Staffing: <strong className="text-slate-800">{p.allocatedCount} / {p.requiredEmployees}</strong></span>
                  <span>Min Exp: <strong className="text-slate-800">{p.minExperienceYears} yrs</strong></span>
                </div>

                <div className="mt-4">
                  <div className="text-xs font-semibold text-slate-500 uppercase mb-1.5">Skill Requirements</div>
                  <div className="flex flex-wrap gap-1.5">
                    {(p.requirements || []).map((r) => (
                      <span
                        key={r.id}
                        className={`px-2 py-1 rounded text-xs font-medium border ${
                          r.mandatory
                            ? 'bg-indigo-50 border-indigo-200 text-indigo-800'
                            : 'bg-slate-50 border-slate-200 text-slate-700'
                        }`}
                      >
                        {r.skillName} · L{r.requiredProficiency} ({r.importanceWeight}%){r.mandatory ? ' *' : ''}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {hasRole('ADMIN', 'RESOURCE_MANAGER', 'PROJECT_MANAGER') && (
                <div className="pt-3 border-t border-slate-100 flex justify-end">
                  <button
                    onClick={() => navigate(`/matching?projectId=${p.id}`)}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-700 text-white text-xs font-semibold rounded-lg hover:bg-indigo-800"
                  >
                    <Sparkles className="w-3.5 h-3.5" /> Match Candidates
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-xl max-w-2xl w-full p-6 shadow-xl my-8">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-900">Create New Project</h3>
              <button onClick={() => setShowModal(false)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <form onSubmit={handleCreate} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <input required placeholder="Code (e.g. PRJ-106)" value={form.projectCode} onChange={(e) => setForm({ ...form, projectCode: e.target.value })} className="px-3 py-2 border rounded-lg text-sm" />
                <input required placeholder="Project Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="px-3 py-2 border rounded-lg text-sm" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input required placeholder="Client Name" value={form.clientName} onChange={(e) => setForm({ ...form, clientName: e.target.value })} className="px-3 py-2 border rounded-lg text-sm" />
                <input required placeholder="Technology Domain" value={form.technologyDomain} onChange={(e) => setForm({ ...form, technologyDomain: e.target.value })} className="px-3 py-2 border rounded-lg text-sm" />
              </div>
              <textarea placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm" rows={2} />
              <div className="grid grid-cols-4 gap-3">
                <input required type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} className="px-3 py-2 border rounded-lg text-sm" />
                <input required type="number" min="1" placeholder="Headcount" value={form.requiredEmployees} onChange={(e) => setForm({ ...form, requiredEmployees: e.target.value })} className="px-3 py-2 border rounded-lg text-sm" />
                <input required type="number" step="0.5" min="0" placeholder="Min Exp" value={form.minExperienceYears} onChange={(e) => setForm({ ...form, minExperienceYears: e.target.value })} className="px-3 py-2 border rounded-lg text-sm" />
                <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} className="px-3 py-2 border rounded-lg text-sm">
                  <option value="CRITICAL">CRITICAL</option>
                  <option value="HIGH">HIGH</option>
                  <option value="MEDIUM">MEDIUM</option>
                  <option value="LOW">LOW</option>
                </select>
              </div>

              <div className="border-t pt-3">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-semibold text-slate-900">
                    Skill Requirements <span className={`ml-2 text-xs ${totalWeight === 100 ? 'text-emerald-700' : 'text-red-600'}`}>(Total Weight: {totalWeight}% / 100%)</span>
                  </span>
                  <button type="button" onClick={addReqRow} className="text-xs font-semibold text-indigo-700 hover:underline">+ Add Skill</button>
                </div>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {form.requirements.map((r, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                      <select required value={r.skillId} onChange={(e) => updateReqRow(idx, 'skillId', e.target.value)} className="col-span-4 px-2 py-1.5 border rounded text-xs">
                        <option value="">Skill...</option>
                        {skills.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                      </select>
                      <select value={r.requiredProficiency} onChange={(e) => updateReqRow(idx, 'requiredProficiency', e.target.value)} className="col-span-2 px-2 py-1.5 border rounded text-xs">
                        {[1, 2, 3, 4, 5].map((l) => <option key={l} value={l}>Lvl {l}</option>)}
                      </select>
                      <input type="number" min="1" max="100" value={r.importanceWeight} onChange={(e) => updateReqRow(idx, 'importanceWeight', e.target.value)} placeholder="Weight %" className="col-span-2 px-2 py-1.5 border rounded text-xs" />
                      <label className="col-span-3 flex items-center gap-1 text-xs">
                        <input type="checkbox" checked={r.mandatory} onChange={(e) => updateReqRow(idx, 'mandatory', e.target.checked)} /> Mandatory
                      </label>
                      <button type="button" onClick={() => removeReqRow(idx)} className="col-span-1 text-red-600 flex justify-center">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 text-sm border rounded-lg">Cancel</button>
                <button type="submit" className="px-4 py-2 text-sm bg-indigo-700 text-white font-semibold rounded-lg hover:bg-indigo-800">Save Project</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

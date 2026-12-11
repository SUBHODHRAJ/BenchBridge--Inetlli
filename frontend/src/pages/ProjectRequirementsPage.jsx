import { useEffect, useState, useCallback } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ListChecks, Plus, Trash2, Save } from 'lucide-react';

export default function ProjectRequirementsPage() {
  const { user } = useAuth();
  const { addToast } = useToast();

  const [projects, setProjects] = useState([]);
  const [skills, setSkills] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [requirements, setRequirements] = useState([]);
  const [saving, setSaving] = useState(false);

  const loadMeta = useCallback(async () => {
    const params = { size: 50 };
    if (user.role === 'PROJECT_MANAGER') params.mineOnly = true;
    const [pRes, sRes] = await Promise.all([api.get('/projects', { params }), api.get('/skills')]);
    const list = pRes.data.content || [];
    setProjects(list);
    setSkills(sRes.data);
    if (list.length > 0 && !selectedProjectId) {
      setSelectedProjectId(String(list[0].id));
    }
  }, [user.role, selectedProjectId]);

  useEffect(() => { loadMeta(); }, [loadMeta]);

  useEffect(() => {
    const proj = projects.find((p) => String(p.id) === String(selectedProjectId));
    if (proj) {
      setRequirements(
        (proj.requirements || []).map((r) => ({
          skillId: String(r.skillId),
          requiredProficiency: r.requiredProficiency,
          importanceWeight: r.importanceWeight,
          mandatory: r.mandatory,
          minYearsExperience: r.minYearsExperience ?? 1.0,
        }))
      );
    } else {
      setRequirements([]);
    }
  }, [selectedProjectId, projects]);

  const totalWeight = requirements.reduce((sum, r) => sum + Number(r.importanceWeight || 0), 0);

  const addRow = () => {
    setRequirements([
      ...requirements,
      { skillId: '', requiredProficiency: 3, importanceWeight: 0, mandatory: false, minYearsExperience: 1.0 },
    ]);
  };

  const updateRow = (idx, field, val) => {
    const next = [...requirements];
    next[idx] = { ...next[idx], [field]: val };
    setRequirements(next);
  };

  const removeRow = (idx) => {
    setRequirements(requirements.filter((_, i) => i !== idx));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (totalWeight !== 100) {
      addToast(`Skill weights must total 100% (currently ${totalWeight}%)`, 'error');
      return;
    }
    setSaving(true);
    try {
      await api.post(`/projects/${selectedProjectId}/requirements`, {
        requirements: requirements.map((r) => ({
          skillId: Number(r.skillId),
          requiredProficiency: Number(r.requiredProficiency),
          importanceWeight: Number(r.importanceWeight),
          mandatory: Boolean(r.mandatory),
          minYearsExperience: Number(r.minYearsExperience),
        })),
      });
      addToast('Project skill requirements updated');
      loadMeta();
    } catch (err) {
      addToast(err.response?.data?.message || 'Failed to update requirements', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Project Skill Requirements</h2>
          <p className="text-sm text-slate-500">Define mandatory and preferred skills, proficiency levels, and 100% importance weights</p>
        </div>
        <select
          value={selectedProjectId}
          onChange={(e) => setSelectedProjectId(e.target.value)}
          className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white min-w-[280px]"
        >
          {projects.map((p) => (
            <option key={p.id} value={p.id}>{p.projectCode} — {p.name}</option>
          ))}
        </select>
      </div>

      {projects.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          No managed projects found. Create a project in Project Portfolio first.
        </div>
      ) : (
        <form onSubmit={handleSave} className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ListChecks className="w-5 h-5 text-indigo-700" />
              <span className="font-semibold text-slate-900">Requirement Matrix</span>
              <span className={`ml-2 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                totalWeight === 100 ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-700'
              }`}>
                Total Weight: {totalWeight}% / 100%
              </span>
            </div>
            <button type="button" onClick={addRow} className="flex items-center gap-1 text-xs font-semibold text-indigo-700 hover:underline">
              <Plus className="w-4 h-4" /> Add Skill Requirement
            </button>
          </div>

          <div className="space-y-2.5">
            {requirements.map((r, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-3 items-center p-3 rounded-lg bg-slate-50 border border-slate-200">
                <select required value={r.skillId} onChange={(e) => updateRow(idx, 'skillId', e.target.value)} className="col-span-4 px-2.5 py-1.5 border rounded-lg text-sm bg-white">
                  <option value="">Select Skill...</option>
                  {skills.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.category})</option>)}
                </select>
                <select value={r.requiredProficiency} onChange={(e) => updateRow(idx, 'requiredProficiency', e.target.value)} className="col-span-2 px-2.5 py-1.5 border rounded-lg text-sm bg-white">
                  {[1, 2, 3, 4, 5].map((l) => <option key={l} value={l}>Level {l}</option>)}
                </select>
                <input type="number" min="1" max="100" required value={r.importanceWeight} onChange={(e) => updateRow(idx, 'importanceWeight', e.target.value)} placeholder="Weight %" className="col-span-2 px-2.5 py-1.5 border rounded-lg text-sm bg-white" />
                <input type="number" step="0.5" min="0" required value={r.minYearsExperience} onChange={(e) => updateRow(idx, 'minYearsExperience', e.target.value)} placeholder="Min Yrs" className="col-span-2 px-2.5 py-1.5 border rounded-lg text-sm bg-white" />
                <label className="col-span-1 flex items-center gap-1 text-xs font-medium text-slate-700">
                  <input type="checkbox" checked={r.mandatory} onChange={(e) => updateRow(idx, 'mandatory', e.target.checked)} /> Mand.
                </label>
                <button type="button" onClick={() => removeRow(idx)} className="col-span-1 text-red-600 hover:text-red-800 flex justify-center">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving || totalWeight !== 100}
              className="flex items-center gap-2 px-5 py-2 bg-indigo-700 text-white text-sm font-semibold rounded-lg hover:bg-indigo-800 disabled:opacity-50"
            >
              <Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save Requirements'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

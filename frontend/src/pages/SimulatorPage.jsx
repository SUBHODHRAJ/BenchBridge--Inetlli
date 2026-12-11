import { useEffect, useState } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import StatusBadge from '../components/StatusBadge';
import { Sliders, ArrowRight } from 'lucide-react';

export default function SimulatorPage() {
  const { user } = useAuth();
  const { addToast } = useToast();

  const [employees, setEmployees] = useState([]);
  const [projects, setProjects] = useState([]);
  const [employeeId, setEmployeeId] = useState('');
  const [projectId, setProjectId] = useState('');
  const [selectedProject, setSelectedProject] = useState(null);
  const [simulatedLevels, setSimulatedLevels] = useState({});
  const [result, setResult] = useState(null);
  const [simulating, setSimulating] = useState(false);

  useEffect(() => {
    const loadMeta = async () => {
      const pRes = await api.get('/projects', { params: { size: 50 } });
      const pList = pRes.data.content || [];
      setProjects(pList);
      if (pList.length > 0) {
        setProjectId(String(pList[0].id));
        setSelectedProject(pList[0]);
      }

      if (user.role === 'EMPLOYEE') {
        const me = await api.get('/employees/me');
        setEmployees([me.data]);
        setEmployeeId(String(me.data.id));
      } else {
        const eRes = await api.get('/employees', { params: { size: 50 } });
        const eList = eRes.data.content || [];
        setEmployees(eList);
        if (eList.length > 0) setEmployeeId(String(eList[0].id));
      }
    };
    loadMeta();
  }, [user.role]);

  useEffect(() => {
    const proj = projects.find((p) => String(p.id) === String(projectId));
    setSelectedProject(proj || null);
    setResult(null);
    if (proj && employeeId) {
      const emp = employees.find((e) => String(e.id) === String(employeeId));
      const init = {};
      (proj.requirements || []).forEach((r) => {
        const existing = emp?.skills?.find((s) => s.skillId === r.skillId);
        init[r.skillId] = existing ? existing.proficiencyLevel : 0;
      });
      setSimulatedLevels(init);
    }
  }, [projectId, employeeId, projects, employees]);

  const handleSimulate = async () => {
    if (!employeeId || !projectId) return;
    setSimulating(true);
    try {
      const simulatedImprovements = Object.entries(simulatedLevels)
        .filter(([, lvl]) => Number(lvl) >= 1)
        .map(([skillId, lvl]) => ({ skillId: Number(skillId), simulatedProficiency: Number(lvl) }));

      const res = await api.post('/simulation/project-readiness', {
        employeeId: Number(employeeId),
        projectId: Number(projectId),
        simulatedImprovements,
      });
      setResult(res.data);
    } catch (err) {
      addToast(err.response?.data?.message || 'Simulation failed', 'error');
    } finally {
      setSimulating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Bench-to-Project Readiness Simulator</h2>
        <p className="text-sm text-slate-500">
          Simulate upskilling outcomes without modifying the employee&apos;s verified skill profile
        </p>
      </div>

      <div className="bg-white p-5 rounded-xl border border-slate-200 grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Employee</label>
          <select
            value={employeeId}
            disabled={user.role === 'EMPLOYEE'}
            onChange={(e) => setEmployeeId(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
          >
            {employees.map((e) => <option key={e.id} value={e.id}>{e.employeeCode} — {e.fullName}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Target Project</label>
          <select
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
          >
            {projects.map((p) => <option key={p.id} value={p.id}>{p.projectCode} — {p.name}</option>)}
          </select>
        </div>
      </div>

      {selectedProject && (
        <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sliders className="w-5 h-5 text-indigo-700" />
              <h3 className="font-semibold text-slate-900">Simulated Training Proficiency Adjustments</h3>
            </div>
            <button
              onClick={handleSimulate}
              disabled={simulating}
              className="px-4 py-2 bg-indigo-700 text-white text-sm font-semibold rounded-lg hover:bg-indigo-800 disabled:opacity-50"
            >
              {simulating ? 'Simulating...' : 'Calculate Projected Readiness'}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(selectedProject.requirements || []).map((req) => (
              <div key={req.skillId} className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between gap-4">
                <div>
                  <div className="font-semibold text-sm text-slate-900">
                    {req.skillName} {req.mandatory && <span className="text-red-600 text-xs">(Mandatory)</span>}
                  </div>
                  <div className="text-xs text-slate-500">Required: Level {req.requiredProficiency}/5 · Weight: {req.importanceWeight}%</div>
                </div>
                <select
                  value={simulatedLevels[req.skillId] ?? 0}
                  onChange={(e) => setSimulatedLevels({ ...simulatedLevels, [req.skillId]: Number(e.target.value) })}
                  className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs bg-white"
                >
                  <option value={0}>0 (Missing)</option>
                  {[1, 2, 3, 4, 5].map((l) => <option key={l} value={l}>Projected Level {l}</option>)}
                </select>
              </div>
            ))}
          </div>
        </div>
      )}

      {result && (
        <div className="bg-white p-6 rounded-xl border border-indigo-200 shadow-sm space-y-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-indigo-700">
            Simulated Readiness Projection (Read-Only Projection)
          </div>
          <div className="flex flex-wrap items-center gap-6">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 min-w-[180px]">
              <div className="text-xs text-slate-500">Current Readiness</div>
              <div className="text-3xl font-bold text-slate-800 mt-1">{result.currentScore}%</div>
              <div className="mt-1"><StatusBadge value={result.currentClassification} /></div>
            </div>
            <ArrowRight className="w-6 h-6 text-indigo-600" />
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 min-w-[180px]">
              <div className="text-xs text-emerald-700 font-semibold">Projected Readiness</div>
              <div className="text-3xl font-bold text-emerald-700 mt-1">{result.projectedScore}%</div>
              <div className="mt-1"><StatusBadge value={result.projectedClassification} /></div>
            </div>
            <div className="flex-1 text-sm text-slate-700">{result.summary}</div>
          </div>
        </div>
      )}
    </div>
  );
}

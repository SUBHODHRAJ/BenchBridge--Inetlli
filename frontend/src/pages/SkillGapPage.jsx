import { useEffect, useState, useCallback } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import StatusBadge from '../components/StatusBadge';
import { Target, BookOpen } from 'lucide-react';

export default function SkillGapPage() {
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [employees, setEmployees] = useState([]);
  const [projects, setProjects] = useState([]);
  const [employeeId, setEmployeeId] = useState(searchParams.get('employeeId') || '');
  const [projectId, setProjectId] = useState(searchParams.get('projectId') || '');
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const loadMeta = async () => {
      const pRes = await api.get('/projects', { params: { size: 50 } });
      const pList = pRes.data.content || [];
      setProjects(pList);
      if (!projectId && pList.length > 0) setProjectId(String(pList[0].id));

      if (user.role === 'EMPLOYEE') {
        const meRes = await api.get('/employees/me');
        setEmployees([meRes.data]);
        setEmployeeId(String(meRes.data.id));
      } else {
        const eRes = await api.get('/employees', { params: { size: 50 } });
        const eList = eRes.data.content || [];
        setEmployees(eList);
        if (!employeeId && eList.length > 0) setEmployeeId(String(eList[0].id));
      }
    };
    loadMeta();
  }, [user.role, employeeId, projectId]);

  const runAnalysis = useCallback(async () => {
    if (!employeeId || !projectId) return;
    setLoading(true);
    try {
      const res = await api.get(`/skill-gaps/employee/${employeeId}/project/${projectId}`);
      setReport(res.data);
    } catch {
      addToast('Failed to analyze skill gaps', 'error');
    } finally {
      setLoading(false);
    }
  }, [employeeId, projectId, addToast]);

  useEffect(() => { runAnalysis(); }, [runAnalysis]);

  const handleGenerateRoadmap = async () => {
    try {
      await api.post('/learning/paths', {
        employeeId: Number(employeeId),
        targetProjectId: Number(projectId),
      });
      addToast('Personalized learning roadmap generated');
      navigate(`/learning?employeeId=${employeeId}`);
    } catch (err) {
      addToast(err.response?.data?.message || 'Failed to generate roadmap', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Skill Gap Analyzer</h2>
          <p className="text-sm text-slate-500">Compare employee proficiencies against project requirements and prioritize upskilling</p>
        </div>
        {report && report.gapsCount > 0 && (
          <button
            onClick={handleGenerateRoadmap}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-700 text-white text-sm font-semibold rounded-lg hover:bg-indigo-800"
          >
            <BookOpen className="w-4 h-4" /> Generate Learning Roadmap
          </button>
        )}
      </div>

      <div className="bg-white p-4 rounded-xl border border-slate-200 grid grid-cols-1 md:grid-cols-2 gap-4">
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

      {loading ? (
        <div className="py-10 text-center text-sm text-slate-500">Analyzing skill gaps...</div>
      ) : report && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <Target className="w-5 h-5 text-indigo-700" />
              <span className="font-semibold text-slate-900">
                {report.employeeName} vs {report.projectName}
              </span>
            </div>
            <div className="flex gap-4 text-xs">
              <span>Requirements: <strong>{report.totalRequirements}</strong></span>
              <span>Total Gaps: <strong className="text-amber-700">{report.gapsCount}</strong></span>
              <span>Mandatory Gaps: <strong className="text-red-600">{report.mandatoryGapsCount}</strong></span>
            </div>
          </div>

          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Priority</th>
                <th className="px-4 py-3">Skill</th>
                <th className="px-4 py-3">Current</th>
                <th className="px-4 py-3">Required</th>
                <th className="px-4 py-3">Weight</th>
                <th className="px-4 py-3">Mandatory</th>
                <th className="px-4 py-3">Gap Severity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {report.gaps.map((g) => (
                <tr key={g.id}>
                  <td className="px-4 py-3 font-semibold text-slate-600">#{g.priorityRank}</td>
                  <td className="px-4 py-3 font-semibold text-slate-900">{g.skillName}</td>
                  <td className="px-4 py-3">{g.currentProficiency} / 5</td>
                  <td className="px-4 py-3">{g.requiredProficiency} / 5</td>
                  <td className="px-4 py-3">{g.importanceWeight}%</td>
                  <td className="px-4 py-3">{g.mandatory ? <span className="text-red-600 font-semibold">Yes</span> : 'Optional'}</td>
                  <td className="px-4 py-3"><StatusBadge value={g.gapSeverity} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

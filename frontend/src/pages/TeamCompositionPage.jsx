import { useEffect, useState, useCallback } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import StatusBadge from '../components/StatusBadge';
import { UsersRound, CheckSquare, Sparkles } from 'lucide-react';

export default function TeamCompositionPage() {
  const { user } = useAuth();
  const { addToast } = useToast();

  const [projects, setProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [candidates, setCandidates] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [teamAnalysis, setTeamAnalysis] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const params = { size: 50 };
    if (user.role === 'PROJECT_MANAGER') params.mineOnly = true;
    api.get('/projects', { params }).then((res) => {
      const list = res.data.content || [];
      setProjects(list);
      if (list.length > 0 && !selectedProjectId) setSelectedProjectId(String(list[0].id));
    });
  }, [user.role, selectedProjectId]);

  const loadCandidates = useCallback(async () => {
    if (!selectedProjectId) return;
    setLoading(true);
    setTeamAnalysis(null);
    setSelectedIds([]);
    try {
      const res = await api.get(`/matching/projects/${selectedProjectId}/results`);
      setCandidates(res.data);
    } catch {
      setCandidates([]);
    } finally {
      setLoading(false);
    }
  }, [selectedProjectId]);

  useEffect(() => { loadCandidates(); }, [loadCandidates]);

  const toggleCandidate = (empId) => {
    setSelectedIds((prev) =>
      prev.includes(empId) ? prev.filter((id) => id !== empId) : [...prev, empId]
    );
  };

  const evaluateTeam = async () => {
    if (selectedIds.length === 0) {
      addToast('Select at least one candidate to evaluate team coverage', 'error');
      return;
    }
    try {
      const res = await api.post('/simulation/what-if-team', {
        projectId: Number(selectedProjectId),
        employeeIds: selectedIds,
      });
      setTeamAnalysis(res.data);
    } catch (err) {
      addToast(err.response?.data?.message || 'Team evaluation failed', 'error');
    }
  };

  const submitTeamRequests = async () => {
    if (selectedIds.length === 0) return;
    let submitted = 0;
    for (const empId of selectedIds) {
      try {
        await api.post('/allocations', {
          projectId: Number(selectedProjectId),
          employeeId: empId,
          allocationPercentage: 100,
          shortlistOnly: false,
          notes: 'Submitted from Team Composition Studio',
        });
        submitted++;
      } catch (err) {
        addToast(err.response?.data?.message || `Skipped employee #${empId}`, 'error');
      }
    }
    if (submitted > 0) {
      addToast(`Submitted ${submitted} allocation request(s) for RM approval`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Team Composition Studio</h2>
          <p className="text-sm text-slate-500">Compose balanced project teams, inspect combined skill coverage, and submit allocation requests</p>
        </div>
        <div className="flex items-center gap-3">
          <select
            value={selectedProjectId}
            onChange={(e) => setSelectedProjectId(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white min-w-[260px]"
          >
            {projects.map((p) => <option key={p.id} value={p.id}>{p.projectCode} — {p.name}</option>)}
          </select>
          <button
            onClick={evaluateTeam}
            disabled={selectedIds.length === 0}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-700 text-white text-sm font-semibold rounded-lg hover:bg-indigo-800 disabled:opacity-50"
          >
            <UsersRound className="w-4 h-4" /> Evaluate Team ({selectedIds.length})
          </button>
          {selectedIds.length > 0 && (
            <button
              onClick={submitTeamRequests}
              className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white text-sm font-semibold rounded-lg hover:bg-emerald-700"
            >
              <CheckSquare className="w-4 h-4" /> Request Allocations
            </button>
          )}
        </div>
      </div>

      {teamAnalysis && (
        <div className="bg-indigo-950 text-white rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs uppercase tracking-wider text-indigo-300 font-semibold">Combined Team Coverage</div>
              <h3 className="text-xl font-bold">{teamAnalysis.projectName} ({teamAnalysis.teamSize} members)</h3>
            </div>
            <div className="flex gap-8 text-center">
              <div>
                <div className="text-3xl font-bold text-emerald-400">{teamAnalysis.totalSkillCoveragePercent}%</div>
                <div className="text-xs text-indigo-200">Total Skill Coverage</div>
              </div>
              <div>
                <div className="text-3xl font-bold text-amber-300">{teamAnalysis.mandatoryCoveragePercent}%</div>
                <div className="text-xs text-indigo-200">Mandatory Coverage</div>
              </div>
              <div>
                <div className="text-3xl font-bold text-white">{teamAnalysis.averageCompatibilityScore}%</div>
                <div className="text-xs text-indigo-200">Avg Compatibility</div>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-6 text-xs text-indigo-100 pt-2 border-t border-indigo-800">
            <span>Covered Skills: <strong className="text-emerald-300">{teamAnalysis.coveredSkills.join(', ') || 'None'}</strong></span>
            <span>Unfilled Gaps: <strong className="text-amber-300">{teamAnalysis.unfilledSkills.join(', ') || 'None'}</strong></span>
          </div>
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between">
          <span className="font-semibold text-slate-900 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-indigo-700" /> Matched Candidates for Team Selection
          </span>
          <span className="text-xs text-slate-500">Select 2+ candidates to simulate combined project skill coverage</span>
        </div>
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading candidates...</div>
        ) : candidates.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">No matching results yet. Run matching in Project Matching Studio first.</div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3 w-10">Pick</th>
                <th className="px-4 py-3">Candidate</th>
                <th className="px-4 py-3">Score</th>
                <th className="px-4 py-3">Classification</th>
                <th className="px-4 py-3">Matching Skills</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {candidates.map((c) => (
                <tr key={c.employeeId} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(c.employeeId)}
                      onChange={() => toggleCandidate(c.employeeId)}
                      className="h-4 w-4 rounded border-slate-300 text-indigo-700"
                    />
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{c.employeeName}</div>
                    <div className="text-xs text-slate-500">{c.employeeCode} · {c.designation} · {c.yearsOfExperience} yrs</div>
                  </td>
                  <td className="px-4 py-3 font-bold text-indigo-700">{c.compatibilityScore}%</td>
                  <td className="px-4 py-3"><StatusBadge value={c.classification} /></td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {(c.matchingSkills || []).map((s) => (
                        <span key={s.skillId} className="px-2 py-0.5 text-xs rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                          {s.skillName} ({s.employeeProficiency}/{s.requiredProficiency})
                        </span>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

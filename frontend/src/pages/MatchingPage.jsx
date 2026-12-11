import { useEffect, useState, useCallback } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import StatusBadge from '../components/StatusBadge';
import { Sparkles, CheckSquare, Users, BookmarkPlus } from 'lucide-react';

export default function MatchingPage() {
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const { addToast } = useToast();
  const isPm = user?.role === 'PROJECT_MANAGER';

  const [projects, setProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState(searchParams.get('projectId') || '');
  const [results, setResults] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [whatIf, setWhatIf] = useState(null);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    const params = { size: 50 };
    if (isPm) params.mineOnly = true;
    api.get('/projects', { params }).then((res) => {
      const list = res.data.content || [];
      setProjects(list);
      if (!selectedProjectId && list.length > 0) {
        setSelectedProjectId(String(list[0].id));
      }
    });
  }, [selectedProjectId, isPm]);

  const loadExistingResults = useCallback(async () => {
    if (!selectedProjectId) return;
    try {
      const res = await api.get(`/matching/projects/${selectedProjectId}/results`);
      setResults(res.data);
    } catch {
      setResults([]);
    }
  }, [selectedProjectId]);

  useEffect(() => { loadExistingResults(); }, [loadExistingResults]);

  const handleRunMatching = async () => {
    if (!selectedProjectId) return;
    setRunning(true);
    setWhatIf(null);
    setSelectedIds([]);
    try {
      const res = await api.post(`/matching/projects/${selectedProjectId}`);
      setResults(res.data);
      addToast(`Evaluated ${res.data.length} bench/training candidates`);
    } catch (err) {
      addToast(err.response?.data?.message || 'Failed to run matching', 'error');
    } finally {
      setRunning(false);
    }
  };

  const handleRequestAllocation = async (employeeId, shortlistOnly = false) => {
    try {
      await api.post('/allocations', {
        projectId: Number(selectedProjectId),
        employeeId,
        allocationPercentage: 100,
        shortlistOnly,
      });
      addToast(shortlistOnly ? 'Candidate shortlisted! Submit from Staffing Tracker.' : 'Allocation request submitted for RM approval');
    } catch (err) {
      addToast(err.response?.data?.message || 'Could not submit allocation', 'error');
    }
  };

  const toggleSelect = (empId) => {
    setSelectedIds((prev) =>
      prev.includes(empId) ? prev.filter((id) => id !== empId) : [...prev, empId]
    );
  };

  const handleWhatIf = async () => {
    if (selectedIds.length === 0) {
      addToast('Select at least 1 candidate to evaluate What-If team coverage', 'error');
      return;
    }
    try {
      const res = await api.post('/simulation/what-if-team', {
        projectId: Number(selectedProjectId),
        employeeIds: selectedIds,
      });
      setWhatIf(res.data);
    } catch {
      addToast('Failed to compute What-If team analysis', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Intelligent Project Matching Engine</h2>
          <p className="text-sm text-slate-500">Weighted deterministic scoring with explainable skill and eligibility breakdowns</p>
        </div>
        <div className="flex items-center gap-3">
          <select
            value={selectedProjectId}
            onChange={(e) => setSelectedProjectId(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white min-w-[260px]"
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>{p.projectCode} — {p.name}</option>
            ))}
          </select>
          <button
            onClick={handleRunMatching}
            disabled={running || !selectedProjectId}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-700 text-white text-sm font-semibold rounded-lg hover:bg-indigo-800 disabled:opacity-50"
          >
            <Sparkles className="w-4 h-4" />
            {running ? 'Calculating...' : 'Run Matching Engine'}
          </button>
          {selectedIds.length > 0 && (
            <button
              onClick={handleWhatIf}
              className="flex items-center gap-2 px-4 py-2 bg-slate-900 text-white text-sm font-semibold rounded-lg hover:bg-slate-800"
            >
              <Users className="w-4 h-4" />
              What-If Team ({selectedIds.length})
            </button>
          )}
        </div>
      </div>

      {whatIf && (
        <div className="bg-indigo-950 text-white rounded-xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs uppercase tracking-wider text-indigo-300 font-semibold">What-If Team Allocation Analysis</div>
              <h3 className="text-lg font-bold">{whatIf.projectName} — {whatIf.teamSize} Selected Members</h3>
            </div>
            <div className="flex gap-6 text-center">
              <div>
                <div className="text-2xl font-bold text-emerald-400">{whatIf.totalSkillCoveragePercent}%</div>
                <div className="text-[11px] text-indigo-200">Total Skill Coverage</div>
              </div>
              <div>
                <div className="text-2xl font-bold text-amber-300">{whatIf.mandatoryCoveragePercent}%</div>
                <div className="text-[11px] text-indigo-200">Mandatory Coverage</div>
              </div>
              <div>
                <div className="text-2xl font-bold text-white">{whatIf.averageCompatibilityScore}%</div>
                <div className="text-[11px] text-indigo-200">Avg Compatibility</div>
              </div>
            </div>
          </div>
          <div className="text-xs text-indigo-200 flex flex-wrap gap-4">
            <span>Covered: <strong className="text-white">{whatIf.coveredSkills.join(', ') || 'None'}</strong></span>
            <span>Unfilled: <strong className="text-amber-300">{whatIf.unfilledSkills.join(', ') || 'None'}</strong></span>
          </div>
        </div>
      )}

      {results.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          Click <strong>Run Matching Engine</strong> to evaluate eligible candidates for this project.
        </div>
      ) : (
        <div className="space-y-4">
          {results.map((r) => (
            <div key={`${r.projectId}-${r.employeeId}`} className="bg-white rounded-xl border border-slate-200 p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(r.employeeId)}
                    onChange={() => toggleSelect(r.employeeId)}
                    className="mt-1.5 h-4 w-4 rounded border-slate-300 text-indigo-700"
                    title="Select for What-If Team Analysis"
                  />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Link to={`/employees/${r.employeeId}`} className="text-lg font-bold text-slate-900 hover:text-indigo-700">
                        {r.employeeName}
                      </Link>
                      <span className="text-xs text-slate-500">{r.employeeCode} · {r.designation} · {r.yearsOfExperience} yrs</span>
                      <StatusBadge value={r.eligibilityStatus} />
                      <StatusBadge value={r.classification} />
                    </div>
                    <p className="text-sm text-slate-600 mt-1.5">{r.explanation}</p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-3xl font-extrabold text-indigo-700">{r.compatibilityScore}%</div>
                  <div className="text-xs text-slate-500">Match Score</div>
                </div>
              </div>

              <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap gap-2 text-xs">
                  {(r.matchingSkills || []).map((s) => (
                    <span key={s.skillId} className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                      ✓ {s.skillName} {s.employeeProficiency}/{s.requiredProficiency}
                    </span>
                  ))}
                  {(r.underdevelopedSkills || []).map((s) => (
                    <span key={s.skillId} className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                      △ {s.skillName} {s.employeeProficiency}/{s.requiredProficiency}
                    </span>
                  ))}
                  {(r.missingSkills || []).map((s) => (
                    <span key={s.skillId} className="px-2 py-0.5 rounded bg-red-50 text-red-800 border border-red-200">
                      ✕ {s.skillName} (Missing)
                    </span>
                  ))}
                </div>

                <div className="flex gap-2">
                  <Link
                    to={`/skill-gaps?employeeId=${r.employeeId}&projectId=${r.projectId}`}
                    className="px-3 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50"
                  >
                    Skill Gap Report
                  </Link>
                  {r.eligibilityStatus === 'ELIGIBLE' && (
                    <>
                      <button
                        onClick={() => handleRequestAllocation(r.employeeId, true)}
                        className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold border border-indigo-300 bg-indigo-50 text-indigo-700 rounded-lg hover:bg-indigo-100"
                      >
                        <BookmarkPlus className="w-3.5 h-3.5" /> Shortlist
                      </button>
                      <button
                        onClick={() => handleRequestAllocation(r.employeeId, false)}
                        className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-emerald-600 text-white rounded-lg hover:bg-emerald-700"
                      >
                        <CheckSquare className="w-3.5 h-3.5" /> Request Allocation
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

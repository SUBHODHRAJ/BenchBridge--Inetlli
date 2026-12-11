import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';
import { useToast } from '../context/ToastContext';
import StatusBadge from '../components/StatusBadge';
import { Clock, AlertTriangle } from 'lucide-react';

export default function BenchManagementPage() {
  const { addToast } = useToast();
  const [bench, setBench] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [departments, setDepartments] = useState([]);
  const [skills, setSkills] = useState([]);
  const [filters, setFilters] = useState({ departmentId: '', minExperience: '', skillId: '', sortBy: 'durationDesc' });
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = { sortBy: filters.sortBy };
      if (filters.departmentId) params.departmentId = filters.departmentId;
      if (filters.minExperience) params.minExperience = filters.minExperience;
      if (filters.skillId) params.skillId = filters.skillId;

      const [benchRes, anaRes, deptRes, skillRes] = await Promise.all([
        api.get('/bench', { params }),
        api.get('/bench/analytics'),
        api.get('/departments'),
        api.get('/skills'),
      ]);
      setBench(benchRes.data);
      setAnalytics(anaRes.data);
      setDepartments(deptRes.data);
      setSkills(skillRes.data);
    } catch {
      addToast('Failed to load bench data', 'error');
    } finally {
      setLoading(false);
    }
  }, [filters, addToast]);

  useEffect(() => { loadData(); }, [loadData]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Bench Management</h2>
        <p className="text-sm text-slate-500">Monitor unallocated talent, bench duration, and configurable risk thresholds</p>
      </div>

      {analytics && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-white p-4 rounded-xl border border-slate-200">
            <div className="text-xs font-semibold text-slate-500 uppercase">Total on Bench</div>
            <div className="text-2xl font-bold text-slate-900 mt-1">{analytics.totalOnBench}</div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200">
            <div className="text-xs font-semibold text-slate-500 uppercase">Average Bench Duration</div>
            <div className="text-2xl font-bold text-amber-700 mt-1">{analytics.averageBenchDays} days</div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200">
            <div className="text-xs font-semibold text-slate-500 uppercase">High Risk (31-60d)</div>
            <div className="text-2xl font-bold text-orange-600 mt-1">{analytics.riskDistribution?.HIGH_RISK || 0}</div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200">
            <div className="text-xs font-semibold text-slate-500 uppercase">Critical (&gt;60d)</div>
            <div className="text-2xl font-bold text-red-600 mt-1">{analytics.riskDistribution?.CRITICAL || 0}</div>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 grid grid-cols-1 md:grid-cols-4 gap-3">
        <select
          value={filters.departmentId}
          onChange={(e) => setFilters({ ...filters, departmentId: e.target.value })}
          className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
        >
          <option value="">All Departments</option>
          {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
        <input
          type="number"
          step="0.5"
          min="0"
          placeholder="Min Experience (yrs)"
          value={filters.minExperience}
          onChange={(e) => setFilters({ ...filters, minExperience: e.target.value })}
          className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
        />
        <select
          value={filters.skillId}
          onChange={(e) => setFilters({ ...filters, skillId: e.target.value })}
          className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
        >
          <option value="">Filter by Skill</option>
          {skills.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <select
          value={filters.sortBy}
          onChange={(e) => setFilters({ ...filters, sortBy: e.target.value })}
          className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
        >
          <option value="durationDesc">Longest Bench Duration First</option>
          <option value="durationAsc">Shortest Bench Duration First</option>
        </select>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Employee</th>
                <th className="px-4 py-3">Department</th>
                <th className="px-4 py-3">Exp</th>
                <th className="px-4 py-3">Bench Start</th>
                <th className="px-4 py-3">Duration</th>
                <th className="px-4 py-3">Risk Level</th>
                <th className="px-4 py-3">Skills</th>
                <th className="px-4 py-3 text-right">Profile</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <tr><td colSpan={8} className="px-4 py-8 text-center text-slate-500">Loading bench pool...</td></tr>
              ) : bench.length === 0 ? (
                <tr><td colSpan={8} className="px-4 py-8 text-center text-slate-500">No bench employees match these criteria.</td></tr>
              ) : (
                bench.map((b) => (
                  <tr key={b.employeeId} className={b.riskLevel === 'CRITICAL' ? 'bg-red-50/40' : ''}>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                        {b.riskLevel === 'CRITICAL' && <AlertTriangle className="w-4 h-4 text-red-600" />}
                        {b.fullName}
                      </div>
                      <div className="text-xs text-slate-500">{b.employeeCode} · {b.designation}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{b.departmentName}</td>
                    <td className="px-4 py-3 text-slate-700">{b.yearsOfExperience} yrs</td>
                    <td className="px-4 py-3 text-slate-600">{b.benchStartDate || '—'}</td>
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      <span className="inline-flex items-center gap-1"><Clock className="w-3.5 h-3.5 text-slate-400" /> {b.benchDurationDays}d</span>
                    </td>
                    <td className="px-4 py-3"><StatusBadge value={b.riskLevel} /></td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {(b.skills || []).slice(0, 3).map((s) => (
                          <span key={s.id} className="px-2 py-0.5 text-xs rounded bg-slate-100 border border-slate-200">
                            {s.skillName} ({s.proficiencyLevel})
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link to={`/employees/${b.employeeId}`} className="text-indigo-700 font-semibold text-xs hover:underline">
                        Inspect
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

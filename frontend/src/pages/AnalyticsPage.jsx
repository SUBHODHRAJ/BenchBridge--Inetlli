import { useEffect, useState, useCallback } from 'react';
import api from '../api/client';
import { useToast } from '../context/ToastContext';
import StatusBadge from '../components/StatusBadge';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from 'recharts';

export default function AnalyticsPage() {
  const { addToast } = useToast();
  const [overview, setOverview] = useState(null);
  const [departments, setDepartments] = useState([]);
  const [filters, setFilters] = useState({ departmentId: '', minExperience: '', status: '' });
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (filters.departmentId) params.departmentId = filters.departmentId;
      if (filters.minExperience) params.minExperience = filters.minExperience;
      if (filters.status) params.status = filters.status;
      const [oRes, dRes] = await Promise.all([
        api.get('/analytics/overview', { params }),
        api.get('/departments'),
      ]);
      setOverview(oRes.data);
      setDepartments(dRes.data);
    } catch {
      addToast('Failed to load analytics', 'error');
    } finally {
      setLoading(false);
    }
  }, [filters, addToast]);

  useEffect(() => { loadData(); }, [loadData]);

  if (loading) return <div className="py-10 text-center text-sm text-slate-500">Loading workforce analytics...</div>;
  if (!overview) return null;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Workforce &amp; Skill Demand Analytics</h2>
        <p className="text-sm text-slate-500">Live aggregations from employee, project, skill gap, and learning records</p>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 grid grid-cols-1 md:grid-cols-3 gap-3">
        <select value={filters.departmentId} onChange={(e) => setFilters({ ...filters, departmentId: e.target.value })} className="px-3 py-2 border rounded-lg text-sm">
          <option value="">All Departments</option>
          {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
        <input type="number" step="0.5" min="0" placeholder="Min Experience (yrs)" value={filters.minExperience} onChange={(e) => setFilters({ ...filters, minExperience: e.target.value })} className="px-3 py-2 border rounded-lg text-sm" />
        <select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })} className="px-3 py-2 border rounded-lg text-sm">
          <option value="">All Allocation Statuses</option>
          <option value="BENCH">BENCH</option>
          <option value="ALLOCATED">ALLOCATED</option>
          <option value="TRAINING">TRAINING</option>
        </select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-5 rounded-xl border border-slate-200">
          <h3 className="font-semibold text-slate-900 mb-4">Most Common Employee Skill Gaps</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={overview.mostCommonSkillGaps || []}>
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#d97706" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200">
          <h3 className="font-semibold text-slate-900 mb-4">Skill Demand vs Bench Supply</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={(overview.skillDemandAnalysis || []).slice(0, 8)}>
                <XAxis dataKey="skillName" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="projectDemandCount" name="Project Demand" fill="#4338ca" radius={[4, 4, 0, 0]} />
                <Bar dataKey="availableBenchSupply" name="Bench Supply (L3+)" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="p-5 border-b border-slate-200">
          <h3 className="font-semibold text-slate-900">Skill Demand &amp; Training Priority Matrix</h3>
        </div>
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Skill</th>
              <th className="px-4 py-3">Project Demand</th>
              <th className="px-4 py-3">Mandatory In</th>
              <th className="px-4 py-3">Bench Supply (L3+)</th>
              <th className="px-4 py-3">Shortage Gap</th>
              <th className="px-4 py-3">Recommendation</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {(overview.skillDemandAnalysis || []).map((s) => (
              <tr key={s.skillName}>
                <td className="px-4 py-3 font-semibold text-slate-900">{s.skillName}</td>
                <td className="px-4 py-3">{s.projectDemandCount}</td>
                <td className="px-4 py-3">{s.mandatoryCount}</td>
                <td className="px-4 py-3">{s.availableBenchSupply}</td>
                <td className="px-4 py-3 font-semibold text-red-600">{s.shortageGap}</td>
                <td className="px-4 py-3"><StatusBadge value={s.priorityRecommendation === 'HIGH_TRAINING_PRIORITY' ? 'HIGH_RISK' : s.priorityRecommendation === 'MODERATE_TRAINING_PRIORITY' ? 'ATTENTION' : 'NORMAL'} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

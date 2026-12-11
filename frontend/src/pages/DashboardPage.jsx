import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import StatusBadge from '../components/StatusBadge';
import {
  Users, Clock, FolderKanban, TrendingUp, Sparkles, BookOpen,
  ArrowRight, AlertTriangle, CheckCircle2, ClipboardList, UserCheck
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';

const COLORS = ['#10b981', '#0d9488', '#f59e0b', '#ef4444', '#6366f1'];

export default function DashboardPage() {
  const { user } = useAuth();
  const [rmData, setRmData] = useState(null);
  const [pmData, setPmData] = useState(null);
  const [adminOverview, setAdminOverview] = useState(null);
  const [empProfile, setEmpProfile] = useState(null);
  const [empMatches, setEmpMatches] = useState([]);
  const [empPaths, setEmpPaths] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        if (user.role === 'EMPLOYEE') {
          const profRes = await api.get('/employees/me');
          setEmpProfile(profRes.data);
          const [matchRes, pathRes] = await Promise.all([
            api.get(`/matching/employees/${profRes.data.id}`),
            api.get(`/learning/paths/${profRes.data.id}`),
          ]);
          setEmpMatches(matchRes.data);
          setEmpPaths(pathRes.data);
        } else if (user.role === 'RESOURCE_MANAGER') {
          const res = await api.get('/analytics/rm-dashboard');
          setRmData(res.data);
        } else if (user.role === 'PROJECT_MANAGER') {
          const res = await api.get('/analytics/pm-dashboard');
          setPmData(res.data);
        } else {
          const res = await api.get('/analytics/overview');
          setAdminOverview(res.data);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [user]);

  if (loading) {
    return <div className="text-sm text-slate-500 py-10 text-center">Loading workspace command center...</div>;
  }

  // 1. EMPLOYEE DASHBOARD
  if (user.role === 'EMPLOYEE' && empProfile) {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">Welcome back, {empProfile.fullName}</h2>
            <p className="text-sm text-slate-500">{empProfile.designation} · {empProfile.departmentName}</p>
          </div>
          <div className="flex items-center gap-3">
            <StatusBadge value={empProfile.allocationStatus} />
            <Link to="/profile" className="px-4 py-2 bg-indigo-700 text-white text-sm font-semibold rounded-lg hover:bg-indigo-800">
              Manage Skills
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <StatCard label="Bench Duration" value={`${empProfile.benchDurationDays} days`} icon={Clock} tone="amber" />
          <StatCard label="Registered Skills" value={empProfile.skills?.length || 0} icon={Sparkles} tone="indigo" />
          <StatCard label="Matching Projects" value={empMatches.filter(m => m.eligibilityStatus === 'ELIGIBLE').length} icon={FolderKanban} tone="emerald" />
          <StatCard label="Learning Roadmaps" value={empPaths.length} icon={BookOpen} tone="indigo" />
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-slate-900">Recommended Project Opportunities</h3>
            <Link to="/learning" className="text-xs font-semibold text-indigo-700 hover:underline flex items-center gap-1">
              View Learning Paths <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="space-y-3">
            {empMatches.slice(0, 5).map((m) => (
              <div key={m.projectId} className="p-4 rounded-lg border border-slate-200 flex flex-wrap items-center justify-between gap-4">
                <div className="max-w-2xl">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-900">{m.projectName}</span>
                    <span className="text-xs text-slate-500">({m.projectCode})</span>
                    <StatusBadge value={m.classification} />
                  </div>
                  <p className="text-xs text-slate-600 mt-1">{m.explanation}</p>
                </div>
                <div className="text-right">
                  <div className="text-2xl font-bold text-indigo-700">{m.compatibilityScore}%</div>
                  <div className="text-[11px] text-slate-500">Compatibility</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // 2. RESOURCE MANAGER — WORKFORCE COMMAND CENTER
  if (user.role === 'RESOURCE_MANAGER' && rmData) {
    const durationChartData = Object.entries(rmData.benchDurationDistribution || {}).map(([name, count]) => ({ name, count }));

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">Workforce Command Center</h2>
            <p className="text-sm text-slate-500">Bench intelligence, deployment readiness, and allocation approvals</p>
          </div>
          <div className="flex gap-2">
            <Link to="/allocations" className="px-4 py-2 bg-teal-600 text-white text-sm font-semibold rounded-lg hover:bg-teal-700">
              Review Approvals ({rmData.pendingApprovalCount})
            </Link>
            <Link to="/bench" className="px-4 py-2 bg-white border border-slate-300 text-slate-700 text-sm font-semibold rounded-lg hover:bg-slate-50">
              Bench Intelligence
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <StatCard label="Total Workforce" value={rmData.totalWorkforce} icon={Users} tone="indigo" />
          <StatCard label="Bench Employees" value={rmData.benchEmployees} icon={Clock} tone="amber" />
          <StatCard label="Critical Bench Risk" value={rmData.criticalBenchRiskCount} sub="> 60 days on bench" icon={AlertTriangle} tone="red" />
          <StatCard label="Ready for Deployment" value={rmData.readyForDeploymentCount} sub="Available immediately" icon={UserCheck} tone="emerald" />
          <StatCard label="Pending Approvals" value={rmData.pendingApprovalCount} sub="Awaiting RM decision" icon={CheckCircle2} tone="teal" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <h3 className="font-semibold text-slate-900 mb-4">Bench Duration Distribution</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={durationChartData}>
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#0d9488" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <h3 className="font-semibold text-slate-900 mb-4">Department Utilization</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={rmData.departmentUtilization || []}>
                  <XAxis dataKey="departmentName" tick={{ fontSize: 11 }} />
                  <YAxis unit="%" domain={[0, 100]} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="utilizationPercent" name="Utilization %" fill="#4338ca" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-semibold text-slate-900">Critical Skill Shortages</h3>
              <Link to="/learning" className="text-xs font-semibold text-teal-700 hover:underline">Skill Development →</Link>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase border-b">
                <tr>
                  <th className="px-4 py-2.5">Skill</th>
                  <th className="px-4 py-2.5">Demand</th>
                  <th className="px-4 py-2.5">Bench Supply</th>
                  <th className="px-4 py-2.5">Shortage</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {(rmData.skillShortages || []).slice(0, 6).map((s) => (
                  <tr key={s.skillName}>
                    <td className="px-4 py-2.5 font-semibold text-slate-900">{s.skillName}</td>
                    <td className="px-4 py-2.5">{s.projectDemandCount}</td>
                    <td className="px-4 py-2.5">{s.availableBenchSupply}</td>
                    <td className="px-4 py-2.5 font-bold text-red-600">{s.shortageGap}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-semibold text-slate-900">Upcoming Resource Demand</h3>
              <Link to="/matching" className="text-xs font-semibold text-teal-700 hover:underline">Match Talent →</Link>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase border-b">
                <tr>
                  <th className="px-4 py-2.5">Project</th>
                  <th className="px-4 py-2.5">Start Date</th>
                  <th className="px-4 py-2.5">Open Seats</th>
                  <th className="px-4 py-2.5">Priority</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {(rmData.upcomingResourceDemand || []).slice(0, 6).map((p) => (
                  <tr key={p.projectId}>
                    <td className="px-4 py-2.5 font-semibold text-slate-900">{p.projectCode} · {p.projectName}</td>
                    <td className="px-4 py-2.5 text-slate-600">{p.startDate}</td>
                    <td className="px-4 py-2.5 font-semibold text-amber-700">{p.openSeats} / {p.requiredEmployees}</td>
                    <td className="px-4 py-2.5"><StatusBadge value={p.priority} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // 3. PROJECT MANAGER — PROJECT COMMAND CENTER
  if (user.role === 'PROJECT_MANAGER' && pmData) {
    const matchChartData = Object.entries(pmData.candidateMatchingDistribution || {})
      .filter(([, val]) => val > 0)
      .map(([name, value]) => ({ name: name.replace(/_/g, ' '), value }));

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">Project Command Center</h2>
            <p className="text-sm text-slate-500">Staffing progress, open skill requirements, and candidate matching for your projects</p>
          </div>
          <div className="flex gap-2">
            <Link to="/projects" className="px-4 py-2 bg-indigo-700 text-white text-sm font-semibold rounded-lg hover:bg-indigo-800">
              Manage Portfolio
            </Link>
            <Link to="/matching" className="px-4 py-2 bg-white border border-slate-300 text-slate-700 text-sm font-semibold rounded-lg hover:bg-slate-50">
              Matching Studio
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <StatCard label="Managed Projects" value={pmData.managedProjectsCount} icon={FolderKanban} tone="indigo" />
          <StatCard label="Open Positions" value={pmData.openStaffingPositions} icon={Users} tone="amber" />
          <StatCard label="Awaiting Staffing" value={pmData.projectsAwaitingStaffing} icon={ClipboardList} tone="indigo" />
          <StatCard label="Awaiting RM Decision" value={pmData.pendingRmDecisionCount} icon={Clock} tone="amber" />
          <StatCard label="Staffing Completion" value={`${pmData.staffingCompletionPercent}%`} icon={TrendingUp} tone="emerald" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <h3 className="font-semibold text-slate-900 mb-4">Open Technical Skill Requirements</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={(pmData.openTechnicalSkillRequirements || []).slice(0, 8)}>
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#4338ca" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <h3 className="font-semibold text-slate-900 mb-4">Candidate Matching Distribution</h3>
            <div className="h-64 flex items-center justify-center">
              {matchChartData.length === 0 ? (
                <p className="text-sm text-slate-500">Run matching on your projects to view candidate distribution.</p>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={matchChartData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={85} label>
                      {matchChartData.map((_, idx) => <Cell key={idx} fill={COLORS[idx % COLORS.length]} />)}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-semibold text-slate-900">Upcoming Project Start Dates</h3>
              <Link to="/project-requirements" className="text-xs font-semibold text-indigo-700 hover:underline">Edit Requirements →</Link>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase border-b">
                <tr>
                  <th className="px-4 py-2.5">Project</th>
                  <th className="px-4 py-2.5">Start Date</th>
                  <th className="px-4 py-2.5">Open Seats</th>
                  <th className="px-4 py-2.5">Priority</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {(pmData.upcomingProjectStartDates || []).map((p) => (
                  <tr key={p.projectId}>
                    <td className="px-4 py-2.5 font-semibold text-slate-900">{p.projectCode} · {p.projectName}</td>
                    <td className="px-4 py-2.5 text-slate-600">{p.startDate}</td>
                    <td className="px-4 py-2.5 font-semibold text-indigo-700">{p.openSeats} / {p.requiredEmployees}</td>
                    <td className="px-4 py-2.5"><StatusBadge value={p.priority} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-semibold text-slate-900">Project Staffing &amp; Skill Coverage</h3>
              <Link to="/team-studio" className="text-xs font-semibold text-indigo-700 hover:underline">Team Studio →</Link>
            </div>
            <div className="p-4 space-y-3">
              {(pmData.projectSkillCoverage || []).map((c) => (
                <div key={c.projectId} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold text-slate-900">{c.projectCode} — {c.projectName}</span>
                    <span className="text-slate-600">{c.allocatedCount}/{c.requiredEmployees} staffed ({c.completionPercent}%) · {c.totalRequirements} skills</span>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-2">
                    <div className="bg-indigo-600 h-2 rounded-full" style={{ width: `${c.completionPercent}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 4. ADMIN OVERVIEW
  if (!adminOverview) {
    return <div className="text-sm text-red-600">Unable to load overview analytics.</div>;
  }

  const riskData = Object.entries(adminOverview.benchRiskDistribution || {}).map(([name, value]) => ({ name: name.replace(/_/g, ' '), value }));
  const demandData = (adminOverview.topDemandedSkills || []).slice(0, 8);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Organization Overview</h2>
          <p className="text-sm text-slate-500">Enterprise workforce utilization, bench risk, and project readiness</p>
        </div>
        <div className="flex gap-2">
          <Link to="/matching" className="px-4 py-2 bg-indigo-700 text-white text-sm font-semibold rounded-lg hover:bg-indigo-800">
            Run Project Matching
          </Link>
          <Link to="/bench" className="px-4 py-2 bg-white border border-slate-300 text-slate-700 text-sm font-semibold rounded-lg hover:bg-slate-50">
            View Bench
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Employees" value={adminOverview.totalEmployees} sub={`${adminOverview.allocatedEmployees} allocated`} icon={Users} tone="indigo" />
        <StatCard label="On Bench" value={adminOverview.benchEmployees} sub={`Avg ${adminOverview.averageBenchDurationDays} days`} icon={Clock} tone="amber" />
        <StatCard label="Utilization Rate" value={`${adminOverview.utilizationPercent}%`} sub={`${adminOverview.trainingEmployees} in training`} icon={TrendingUp} tone="emerald" />
        <StatCard label="Open / Active Projects" value={`${adminOverview.openProjects} / ${adminOverview.activeProjects}`} sub={`${adminOverview.completedLearningItems}/${adminOverview.totalLearningItems} learning items`} icon={FolderKanban} tone="indigo" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h3 className="font-semibold text-slate-900 mb-4">Top Demanded Technical Skills</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={demandData}>
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#4338ca" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h3 className="font-semibold text-slate-900 mb-4">Bench Risk Distribution</h3>
          <div className="h-64 flex items-center justify-center">
            {riskData.length === 0 ? (
              <p className="text-sm text-slate-500">No bench employees currently.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={riskData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={85} label>
                    {riskData.map((_, idx) => <Cell key={idx} fill={COLORS[idx % COLORS.length]} />)}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value, sub, icon: Icon, tone }) {
  const tones = {
    indigo: 'bg-indigo-50 text-indigo-700',
    teal: 'bg-teal-50 text-teal-700',
    amber: 'bg-amber-50 text-amber-700',
    emerald: 'bg-emerald-50 text-emerald-700',
    red: 'bg-red-50 text-red-700',
  };
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 flex items-start justify-between">
      <div>
        <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">{label}</div>
        <div className="text-2xl font-bold text-slate-900 mt-1">{value}</div>
        {sub && <div className="text-xs text-slate-500 mt-1">{sub}</div>}
      </div>
      <div className={`p-2.5 rounded-lg ${tones[tone] || tones.indigo}`}>
        <Icon className="w-5 h-5" />
      </div>
    </div>
  );
}

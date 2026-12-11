import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  LayoutDashboard,
  Users,
  Clock,
  FolderKanban,
  Sparkles,
  Target,
  BookOpen,
  Sliders,
  CheckSquare,
  BarChart3,
  ShieldCheck,
  Settings,
  LogOut,
  Briefcase,
  Award,
  ListChecks,
  UsersRound,
  Search,
} from 'lucide-react';

const RM_NAV = [
  { to: '/', label: 'Workforce Command Center', icon: LayoutDashboard },
  { to: '/employees', label: 'Employee Workforce Directory', icon: Users },
  { to: '/bench', label: 'Bench Intelligence', icon: Clock },
  { to: '/matching', label: 'Resource Matching & Availability', icon: Sparkles },
  { to: '/allocations', label: 'Allocation Approval Center', icon: CheckSquare },
  { to: '/learning', label: 'Workforce Skill Development', icon: BookOpen },
  { to: '/analytics', label: 'Workforce Planning & Analytics', icon: BarChart3 },
  { to: '/admin/users', label: 'Users, Audit & Compliance', icon: ShieldCheck },
  { to: '/settings', label: 'Settings', icon: Settings },
];

const PM_NAV = [
  { to: '/', label: 'Project Command Center', icon: LayoutDashboard },
  { to: '/projects', label: 'Project Portfolio', icon: FolderKanban },
  { to: '/project-requirements', label: 'Project Requirements', icon: ListChecks },
  { to: '/employees', label: 'Talent Discovery', icon: Search },
  { to: '/matching', label: 'Project Matching Studio', icon: Sparkles },
  { to: '/team-studio', label: 'Team Composition Studio', icon: UsersRound },
  { to: '/allocations', label: 'Staffing & Allocation Tracker', icon: CheckSquare },
  { to: '/skill-gaps', label: 'Project Skill Gap & Readiness', icon: Target },
  { to: '/analytics', label: 'Project Analytics', icon: BarChart3 },
  { to: '/settings', label: 'Settings & Profile', icon: Settings },
];

const ADMIN_NAV = [
  { to: '/', label: 'Overview', icon: LayoutDashboard },
  { to: '/employees', label: 'Employees', icon: Users },
  { to: '/bench', label: 'Bench Management', icon: Clock },
  { to: '/projects', label: 'Projects', icon: FolderKanban },
  { to: '/matching', label: 'Project Matching', icon: Sparkles },
  { to: '/skill-gaps', label: 'Skill Gap Analysis', icon: Target },
  { to: '/learning', label: 'Learning Paths', icon: BookOpen },
  { to: '/simulator', label: 'Readiness Simulator', icon: Sliders },
  { to: '/allocations', label: 'Allocation', icon: CheckSquare },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/admin/users', label: 'Users & Audit', icon: ShieldCheck },
  { to: '/settings', label: 'Settings', icon: Settings },
];

const EMPLOYEE_NAV = [
  { to: '/', label: 'Overview', icon: LayoutDashboard },
  { to: '/profile', label: 'My Profile & Skills', icon: Award },
  { to: '/projects', label: 'Projects', icon: FolderKanban },
  { to: '/skill-gaps', label: 'Skill Gap Analysis', icon: Target },
  { to: '/learning', label: 'Learning Paths', icon: BookOpen },
  { to: '/simulator', label: 'Readiness Simulator', icon: Sliders },
  { to: '/allocations', label: 'My Allocations', icon: CheckSquare },
];

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const role = user?.role;
  const visibleNav =
    role === 'RESOURCE_MANAGER'
      ? RM_NAV
      : role === 'PROJECT_MANAGER'
      ? PM_NAV
      : role === 'ADMIN'
      ? ADMIN_NAV
      : EMPLOYEE_NAV;

  const isRm = role === 'RESOURCE_MANAGER';
  const isPm = role === 'PROJECT_MANAGER';

  const activeNavClass = isRm
    ? 'bg-teal-600 text-white'
    : 'bg-indigo-600 text-white';

  const workspaceTitle = isRm
    ? 'Resource Manager — Workforce Operations Workspace'
    : isPm
    ? 'Project Manager — Project Delivery & Staffing Workspace'
    : 'Enterprise Bench & Project Allocation Platform';

  const workspaceBadge = isRm
    ? { text: 'Workforce Hub', cls: 'bg-teal-50 text-teal-800 border-teal-200' }
    : isPm
    ? { text: 'Project Delivery Hub', cls: 'bg-indigo-50 text-indigo-800 border-indigo-200' }
    : { text: 'Deterministic Matching Engine', cls: 'bg-slate-100 text-slate-700 border-slate-200' };

  return (
    <div className="min-h-screen flex bg-slate-50">
      <aside className="w-68 bg-slate-900 text-slate-200 flex flex-col shrink-0">
        <div className="h-16 px-5 flex items-center gap-3 border-b border-slate-800">
          <div className={`w-9 h-9 rounded-lg flex items-center justify-center text-white font-bold ${isRm ? 'bg-teal-600' : 'bg-indigo-600'}`}>
            <Briefcase className="w-5 h-5" />
          </div>
          <div>
            <div className="font-bold text-white tracking-tight leading-none">BenchBridge</div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              {isRm ? 'Workforce Command' : isPm ? 'Project Staffing' : 'Workforce Intelligence'}
            </div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? activeNavClass
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800">
          <div className="mb-3">
            <div className="text-sm font-semibold text-white truncate">{user?.fullName}</div>
            <div className="text-xs text-slate-400 truncate">{user?.email}</div>
            <span className={`inline-block mt-1 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider rounded border ${
              isRm
                ? 'bg-teal-950 text-teal-300 border-teal-800'
                : 'bg-indigo-950 text-indigo-300 border-indigo-800'
            }`}>
              {user?.role?.replace(/_/g, ' ')}
            </span>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 hover:text-white transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between shrink-0">
          <h1 className="text-lg font-semibold text-slate-800 truncate">{workspaceTitle}</h1>
          <span className={`px-3 py-1 rounded-full text-xs font-semibold border ${workspaceBadge.cls}`}>
            {workspaceBadge.text}
          </span>
        </header>
        <main className="flex-1 p-6 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

const STYLE_MAP = {
  // Allocation statuses
  BENCH: 'bg-amber-100 text-amber-800 border-amber-200',
  ALLOCATED: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  TRAINING: 'bg-indigo-100 text-indigo-800 border-indigo-200',
  NOTICE_PERIOD: 'bg-red-100 text-red-800 border-red-200',
  UNAVAILABLE: 'bg-slate-200 text-slate-700 border-slate-300',

  // Bench risk
  NORMAL: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  ATTENTION: 'bg-amber-100 text-amber-800 border-amber-200',
  HIGH_RISK: 'bg-orange-100 text-orange-800 border-orange-200',
  CRITICAL: 'bg-red-100 text-red-800 border-red-200',

  // Match classification & eligibility
  EXCELLENT_MATCH: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  STRONG_MATCH: 'bg-teal-100 text-teal-800 border-teal-200',
  PARTIAL_MATCH: 'bg-amber-100 text-amber-800 border-amber-200',
  LOW_MATCH: 'bg-slate-200 text-slate-700 border-slate-300',
  NOT_ELIGIBLE: 'bg-red-100 text-red-800 border-red-200',
  ELIGIBLE: 'bg-emerald-100 text-emerald-800 border-emerald-200',

  // Project & Allocation statuses
  OPEN: 'bg-indigo-100 text-indigo-800 border-indigo-200',
  STAFFING: 'bg-amber-100 text-amber-800 border-amber-200',
  ACTIVE: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  PLANNING: 'bg-slate-200 text-slate-700 border-slate-300',
  COMPLETED: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  CANCELLED: 'bg-red-100 text-red-800 border-red-200',
  PENDING_APPROVAL: 'bg-amber-100 text-amber-800 border-amber-200',
  APPROVED: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  REJECTED: 'bg-red-100 text-red-800 border-red-200',
  SHORTLISTED: 'bg-indigo-100 text-indigo-800 border-indigo-200',

  // Gap severity & Learning
  NONE: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  LOW: 'bg-slate-100 text-slate-700 border-slate-200',
  MEDIUM: 'bg-amber-100 text-amber-800 border-amber-200',
  HIGH: 'bg-orange-100 text-orange-800 border-orange-200',
  NOT_STARTED: 'bg-slate-100 text-slate-700 border-slate-200',
  IN_PROGRESS: 'bg-indigo-100 text-indigo-800 border-indigo-200',
};

export default function StatusBadge({ value }) {
  const label = (value || '').replace(/_/g, ' ');
  const cls = STYLE_MAP[value] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${cls}`}>
      {label}
    </span>
  );
}

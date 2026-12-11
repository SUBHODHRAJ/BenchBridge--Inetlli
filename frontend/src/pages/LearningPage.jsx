import { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import StatusBadge from '../components/StatusBadge';
import { BookOpen, ExternalLink, RefreshCw } from 'lucide-react';

export default function LearningPage() {
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const { addToast } = useToast();

  const [employees, setEmployees] = useState([]);
  const [employeeId, setEmployeeId] = useState(searchParams.get('employeeId') || '');
  const [paths, setPaths] = useState([]);
  const [resources, setResources] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadMeta = async () => {
      const rRes = await api.get('/learning/resources');
      setResources(rRes.data);

      if (user.role === 'EMPLOYEE') {
        const me = await api.get('/employees/me');
        setEmployees([me.data]);
        setEmployeeId(String(me.data.id));
      } else {
        const eRes = await api.get('/employees', { params: { size: 50 } });
        const list = eRes.data.content || [];
        setEmployees(list);
        if (!employeeId && list.length > 0) setEmployeeId(String(list[0].id));
      }
    };
    loadMeta();
  }, [user.role, employeeId]);

  const loadPaths = useCallback(async () => {
    if (!employeeId) return;
    setLoading(true);
    try {
      const res = await api.get(`/learning/paths/${employeeId}`);
      setPaths(res.data);
    } catch {
      addToast('Failed to load learning paths', 'error');
    } finally {
      setLoading(false);
    }
  }, [employeeId, addToast]);

  useEffect(() => { loadPaths(); }, [loadPaths]);

  const handleUpdateProgress = async (item, status, requestReassessment = false) => {
    if (!item.progressId) return;
    try {
      const percent = status === 'COMPLETED' ? 100 : status === 'IN_PROGRESS' ? 50 : 0;
      await api.put(`/learning/progress/${item.progressId}`, {
        progressStatus: status,
        progressPercent: percent,
        requestReassessment,
        notes: requestReassessment ? 'Completed module; requesting manager skill reassessment' : item.notes,
      });
      addToast(requestReassessment ? 'Reassessment requested!' : 'Learning progress updated');
      loadPaths();
    } catch (err) {
      addToast(err.response?.data?.message || 'Failed to update progress', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Learning Roadmaps &amp; Resources</h2>
          <p className="text-sm text-slate-500">Personalized skill-gap training plans and reassessment workflow</p>
        </div>
        {user.role !== 'EMPLOYEE' && (
          <select
            value={employeeId}
            onChange={(e) => setEmployeeId(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white min-w-[240px]"
          >
            {employees.map((e) => <option key={e.id} value={e.id}>{e.employeeCode} — {e.fullName}</option>)}
          </select>
        )}
      </div>

      {loading ? (
        <div className="py-10 text-center text-sm text-slate-500">Loading roadmaps...</div>
      ) : paths.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          No learning roadmaps generated yet. Go to <strong>Skill Gap Analysis</strong> to generate one for a target project.
        </div>
      ) : (
        <div className="space-y-5">
          {paths.map((path) => (
            <div key={path.id} className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">{path.title}</h3>
                  <p className="text-xs text-slate-500">
                    {path.completedItems} of {path.totalItems} modules completed · {path.totalEstimatedHours} estimated hours
                  </p>
                </div>
                <StatusBadge value={path.status} />
              </div>

              <div className="space-y-3">
                {path.items.map((item) => (
                  <div key={item.id} className="p-4 rounded-lg border border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900">{item.skillName}</span>
                        <StatusBadge value={item.progressStatus} />
                        <span className="text-xs px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-600">
                          Priority: {item.priority}
                        </span>
                        {item.reassessmentRequested && (
                          <span className="text-xs px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-semibold">
                            Reassessment Requested
                          </span>
                        )}
                      </div>
                      <div className="text-sm text-slate-700 mt-1 flex items-center gap-2">
                        <BookOpen className="w-4 h-4 text-indigo-700" />
                        <span>{item.resource.title}</span>
                        <span className="text-xs text-slate-500">({item.resource.resourceType} · {item.estimatedHours}h)</span>
                        <a
                          href={item.resource.resourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-indigo-700 hover:underline inline-flex items-center gap-1 text-xs font-medium"
                        >
                          Open <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <select
                        value={item.progressStatus}
                        onChange={(e) => handleUpdateProgress(item, e.target.value, false)}
                        className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs bg-white"
                      >
                        <option value="NOT_STARTED">Not Started</option>
                        <option value="IN_PROGRESS">In Progress</option>
                        <option value="COMPLETED">Completed</option>
                      </select>
                      {item.progressStatus === 'COMPLETED' && !item.reassessmentRequested && (
                        <button
                          onClick={() => handleUpdateProgress(item, 'COMPLETED', true)}
                          className="flex items-center gap-1 px-3 py-1.5 bg-indigo-700 text-white text-xs font-semibold rounded-lg hover:bg-indigo-800"
                        >
                          <RefreshCw className="w-3.5 h-3.5" /> Request Reassessment
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Catalog */}
      <div className="bg-white rounded-xl border border-slate-200 p-5">
        <h3 className="text-lg font-semibold text-slate-900 mb-3">Enterprise Learning Resource Catalog ({resources.length})</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {resources.map((r) => (
            <div key={r.id} className="p-3.5 rounded-lg border border-slate-200 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-xs text-indigo-700 font-semibold">
                  <span>{r.skillName}</span>
                  <span>{r.resourceType}</span>
                </div>
                <div className="font-semibold text-slate-900 text-sm mt-1">{r.title}</div>
                <div className="text-xs text-slate-500 mt-1">{r.difficultyLevel} · {r.estimatedHours} hrs</div>
              </div>
              <a href={r.resourceUrl} target="_blank" rel="noreferrer" className="mt-2 text-xs font-semibold text-indigo-700 hover:underline inline-flex items-center gap-1">
                Launch Resource <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

import { useEffect, useState, useCallback } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import StatusBadge from '../components/StatusBadge';
import { CheckCircle, XCircle, History, Send, Ban } from 'lucide-react';

export default function AllocationsPage() {
  const { user, hasRole } = useAuth();
  const { addToast } = useToast();

  const [allocations, setAllocations] = useState([]);
  const [history, setHistory] = useState([]);
  const [selectedAllocId, setSelectedAllocId] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [loading, setLoading] = useState(true);

  const isRm = hasRole('ADMIN', 'RESOURCE_MANAGER');
  const isPm = user?.role === 'PROJECT_MANAGER';

  const loadAllocations = useCallback(async () => {
    setLoading(true);
    try {
      let params = {};
      if (user.role === 'EMPLOYEE' && user.employeeId) {
        params = { employeeId: user.employeeId };
      }
      const res = await api.get('/allocations', { params });
      setAllocations(res.data);
    } catch {
      addToast('Failed to load allocations', 'error');
    } finally {
      setLoading(false);
    }
  }, [user, addToast]);

  useEffect(() => { loadAllocations(); }, [loadAllocations]);

  const handleSubmitShortlist = async (id) => {
    try {
      await api.put(`/allocations/${id}/submit`);
      addToast('Submitted to Resource Manager for approval');
      loadAllocations();
    } catch (err) {
      addToast(err.response?.data?.message || 'Submission failed', 'error');
    }
  };

  const handleApprove = async (id) => {
    try {
      await api.put(`/allocations/${id}/approve`, { remarks: 'Approved by Resource Manager' });
      addToast('Allocation approved! Employee status updated to ALLOCATED.');
      loadAllocations();
    } catch (err) {
      addToast(err.response?.data?.message || 'Approval failed', 'error');
    }
  };

  const handleReject = async (e) => {
    e.preventDefault();
    if (!rejectTarget) return;
    try {
      await api.put(`/allocations/${rejectTarget}/reject`, { remarks: rejectReason });
      addToast('Allocation request rejected');
      setRejectTarget(null);
      setRejectReason('');
      loadAllocations();
    } catch (err) {
      addToast(err.response?.data?.message || 'Rejection failed', 'error');
    }
  };

  const handleCancel = async (id) => {
    try {
      await api.put(`/allocations/${id}/cancel`, { remarks: 'Cancelled by requester/manager' });
      addToast('Allocation cancelled');
      loadAllocations();
    } catch (err) {
      addToast(err.response?.data?.message || 'Cancel failed', 'error');
    }
  };

  const viewHistory = async (id) => {
    setSelectedAllocId(id);
    try {
      const res = await api.get(`/allocations/${id}/history`);
      setHistory(res.data);
    } catch {
      setHistory([]);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">
          {isRm ? 'Allocation Approval Center' : isPm ? 'Staffing & Allocation Tracker' : 'Resource Allocation'}
        </h2>
        <p className="text-sm text-slate-500">
          {isRm
            ? 'Review match scores, verify availability, and approve or reject incoming allocation requests'
            : 'Track shortlisted candidates, submit requests for RM approval, and monitor staffing status'}
        </p>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Employee</th>
                <th className="px-4 py-3">Project</th>
                <th className="px-4 py-3">Match Score</th>
                <th className="px-4 py-3">Period</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Decision / Notes</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-500">Loading allocations...</td></tr>
              ) : allocations.length === 0 ? (
                <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-500">No allocation records found.</td></tr>
              ) : (
                allocations.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{a.employeeName}</div>
                      <div className="text-xs text-slate-500">{a.employeeCode} · {a.departmentName}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{a.projectName}</div>
                      <div className="text-xs text-slate-500">{a.projectCode}</div>
                    </td>
                    <td className="px-4 py-3 font-semibold text-indigo-700">
                      {a.matchScoreAtAllocation != null ? `${a.matchScoreAtAllocation}%` : '—'}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{a.startDate} → {a.endDate || 'Ongoing'}</td>
                    <td className="px-4 py-3"><StatusBadge value={a.status} /></td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <div>{a.approvedByName || (a.status === 'PENDING_APPROVAL' ? 'Awaiting RM' : '—')}</div>
                      {a.notes && <div className="text-slate-400 truncate max-w-[180px]">{a.notes}</div>}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {a.status === 'SHORTLISTED' && (isPm || isRm) && (
                          <button
                            onClick={() => handleSubmitShortlist(a.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-indigo-700 text-white text-xs font-semibold rounded hover:bg-indigo-800"
                          >
                            <Send className="w-3.5 h-3.5" /> Submit
                          </button>
                        )}
                        {a.status === 'PENDING_APPROVAL' && isRm && (
                          <>
                            <button
                              onClick={() => handleApprove(a.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-600 text-white text-xs font-semibold rounded hover:bg-emerald-700"
                            >
                              <CheckCircle className="w-3.5 h-3.5" /> Approve
                            </button>
                            <button
                              onClick={() => { setRejectTarget(a.id); setRejectReason(''); }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 bg-red-600 text-white text-xs font-semibold rounded hover:bg-red-700"
                            >
                              <Ban className="w-3.5 h-3.5" /> Reject
                            </button>
                          </>
                        )}
                        {(a.status === 'SHORTLISTED' || a.status === 'PENDING_APPROVAL' || (a.status === 'APPROVED' && isRm)) && (isRm || isPm) && (
                          <button
                            onClick={() => handleCancel(a.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-100 text-slate-700 border border-slate-300 text-xs font-semibold rounded hover:bg-slate-200"
                          >
                            <XCircle className="w-3.5 h-3.5" /> Cancel
                          </button>
                        )}
                        <button
                          onClick={() => viewHistory(a.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 border border-slate-300 text-slate-700 text-xs font-semibold rounded hover:bg-slate-50"
                        >
                          <History className="w-3.5 h-3.5" /> History
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {rejectTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleReject} className="bg-white rounded-xl max-w-md w-full p-6 shadow-xl space-y-4">
            <h3 className="text-lg font-bold text-slate-900">Reject Allocation Request #{rejectTarget}</h3>
            <textarea
              required
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Provide reason for rejection (recorded in audit history)..."
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRejectTarget(null)} className="px-4 py-2 text-sm border rounded-lg">Cancel</button>
              <button type="submit" className="px-4 py-2 text-sm bg-red-600 text-white font-semibold rounded-lg hover:bg-red-700">Confirm Reject</button>
            </div>
          </form>
        </div>
      )}

      {selectedAllocId && (
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h3 className="font-semibold text-slate-900 mb-3">Allocation #{selectedAllocId} Audit History</h3>
          <div className="space-y-2">
            {history.map((h) => (
              <div key={h.id} className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
                <div>
                  <span className="font-semibold text-slate-900">{h.previousStatus || 'NEW'} → {h.newStatus}</span>
                  <span className="text-slate-600 ml-2">by {h.changedByName}</span>
                  <span className="text-slate-500 ml-2">— {h.remarks}</span>
                </div>
                <div className="text-slate-400">{new Date(h.changedAt).toLocaleString()}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

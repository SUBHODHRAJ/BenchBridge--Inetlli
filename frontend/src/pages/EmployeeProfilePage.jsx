import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import StatusBadge from '../components/StatusBadge';
import { Plus, Trash2, CheckCircle, Award } from 'lucide-react';

export default function EmployeeProfilePage() {
  const { id } = useParams();
  const { user, hasRole } = useAuth();
  const { addToast } = useToast();

  const [employee, setEmployee] = useState(null);
  const [allSkills, setAllSkills] = useState([]);
  const [benchHistory, setBenchHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [skillForm, setSkillForm] = useState({ skillId: '', proficiencyLevel: 3, yearsOfExperience: '2.0', certification: '' });

  const loadProfile = useCallback(async () => {
    setLoading(true);
    try {
      const empRes = id ? await api.get(`/employees/${id}`) : await api.get('/employees/me');
      setEmployee(empRes.data);
      const [skillsRes, histRes] = await Promise.all([
        api.get('/skills'),
        api.get(`/bench/${empRes.data.id}/history`),
      ]);
      setAllSkills(skillsRes.data);
      setBenchHistory(histRes.data);
    } catch {
      addToast('Failed to load employee profile', 'error');
    } finally {
      setLoading(false);
    }
  }, [id, addToast]);

  useEffect(() => { loadProfile(); }, [loadProfile]);

  const canEditSkills = employee && (hasRole('ADMIN', 'RESOURCE_MANAGER') || user?.email === employee.email);

  const handleAddSkill = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/employees/${employee.id}/skills`, {
        skillId: Number(skillForm.skillId),
        proficiencyLevel: Number(skillForm.proficiencyLevel),
        yearsOfExperience: Number(skillForm.yearsOfExperience),
        certification: skillForm.certification || null,
      });
      addToast('Skill added to profile');
      setSkillForm({ skillId: '', proficiencyLevel: 3, yearsOfExperience: '2.0', certification: '' });
      loadProfile();
    } catch (err) {
      addToast(err.response?.data?.message || 'Could not add skill', 'error');
    }
  };

  const handleUpdateSkill = async (sk, newLevel) => {
    try {
      await api.put(`/employees/${employee.id}/skills/${sk.skillId}`, {
        skillId: sk.skillId,
        proficiencyLevel: Number(newLevel),
        yearsOfExperience: sk.yearsOfExperience,
        certification: sk.certification,
      });
      addToast(`Updated ${sk.skillName} proficiency`);
      loadProfile();
    } catch (err) {
      addToast(err.response?.data?.message || 'Update failed', 'error');
    }
  };

  const handleRemoveSkill = async (skillId) => {
    try {
      await api.delete(`/employees/${employee.id}/skills/${skillId}`);
      addToast('Skill removed');
      loadProfile();
    } catch {
      addToast('Failed to remove skill', 'error');
    }
  };

  const handleVerifyReassessment = async (skillId, level) => {
    try {
      await api.post(`/employees/${employee.id}/skills/${skillId}/verify`, { proficiencyLevel: level });
      addToast('Skill reassessment verified');
      loadProfile();
    } catch {
      addToast('Verification failed', 'error');
    }
  };

  if (loading) return <div className="py-10 text-center text-sm text-slate-500">Loading profile...</div>;
  if (!employee) return <div className="py-10 text-center text-sm text-red-600">Employee profile not found.</div>;

  const existingIds = new Set((employee.skills || []).map((s) => s.skillId));
  const availableSkills = allSkills.filter((s) => !existingIds.has(s.id));

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 p-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="text-2xl font-bold text-slate-900">{employee.fullName}</h2>
            <StatusBadge value={employee.allocationStatus} />
          </div>
          <p className="text-sm text-slate-600 mt-1">
            {employee.employeeCode} · {employee.designation} · {employee.departmentName}
          </p>
          <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-500">
            <span>Experience: <strong className="text-slate-800">{employee.yearsOfExperience} yrs</strong></span>
            <span>Bench Duration: <strong className="text-slate-800">{employee.benchDurationDays} days</strong></span>
            <span>Available: <strong className="text-slate-800">{employee.availabilityDate || 'Immediate'}</strong></span>
            <span>Location: <strong className="text-slate-800">{employee.location || 'N/A'}</strong></span>
          </div>
        </div>
        <div className="text-xs text-slate-500 text-right">
          <div>Preferred Domains: <strong className="text-slate-800">{employee.preferredDomains || 'Any'}</strong></div>
          <div className="mt-1">Preferred Project Type: <strong className="text-slate-800">{employee.preferredProjectType || 'Any'}</strong></div>
        </div>
      </div>

      {/* Skill Matrix */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Award className="w-5 h-5 text-indigo-700" />
          <h3 className="text-lg font-semibold text-slate-900">Technical &amp; Domain Skill Matrix</h3>
        </div>

        {canEditSkills && (
          <form onSubmit={handleAddSkill} className="grid grid-cols-1 md:grid-cols-5 gap-3 p-4 bg-slate-50 rounded-lg border border-slate-200">
            <select
              required
              value={skillForm.skillId}
              onChange={(e) => setSkillForm({ ...skillForm, skillId: e.target.value })}
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
            >
              <option value="">Select Skill...</option>
              {availableSkills.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.category})</option>)}
            </select>
            <select
              value={skillForm.proficiencyLevel}
              onChange={(e) => setSkillForm({ ...skillForm, proficiencyLevel: e.target.value })}
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
            >
              <option value={1}>1 - Beginner</option>
              <option value={2}>2 - Basic</option>
              <option value={3}>3 - Intermediate</option>
              <option value={4}>4 - Advanced</option>
              <option value={5}>5 - Expert</option>
            </select>
            <input
              type="number"
              step="0.5"
              min="0"
              required
              value={skillForm.yearsOfExperience}
              onChange={(e) => setSkillForm({ ...skillForm, yearsOfExperience: e.target.value })}
              placeholder="Years exp"
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
            <input
              type="text"
              value={skillForm.certification}
              onChange={(e) => setSkillForm({ ...skillForm, certification: e.target.value })}
              placeholder="Certification (optional)"
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
            <button type="submit" className="flex items-center justify-center gap-1.5 px-4 py-2 bg-indigo-700 text-white text-sm font-semibold rounded-lg hover:bg-indigo-800">
              <Plus className="w-4 h-4" /> Add Skill
            </button>
          </form>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Skill</th>
                <th className="px-4 py-2.5">Category</th>
                <th className="px-4 py-2.5">Proficiency (1-5)</th>
                <th className="px-4 py-2.5">Exp</th>
                <th className="px-4 py-2.5">Certification</th>
                <th className="px-4 py-2.5">Status</th>
                {canEditSkills && <th className="px-4 py-2.5 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {(employee.skills || []).map((sk) => (
                <tr key={sk.id}>
                  <td className="px-4 py-3 font-semibold text-slate-900">{sk.skillName}</td>
                  <td className="px-4 py-3 text-slate-600">{sk.category}</td>
                  <td className="px-4 py-3">
                    {canEditSkills ? (
                      <select
                        value={sk.proficiencyLevel}
                        onChange={(e) => handleUpdateSkill(sk, e.target.value)}
                        className="px-2 py-1 border border-slate-300 rounded text-xs"
                      >
                        {[1, 2, 3, 4, 5].map((l) => <option key={l} value={l}>{l} / 5</option>)}
                      </select>
                    ) : (
                      <span>{sk.proficiencyLevel}/5 ({sk.proficiencyLabel})</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{sk.yearsOfExperience} yrs</td>
                  <td className="px-4 py-3 text-slate-600">{sk.certification || '—'}</td>
                  <td className="px-4 py-3">
                    {sk.reassessmentRequested ? (
                      <span className="text-xs font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                        Reassessment Requested
                      </span>
                    ) : (
                      <span className="text-xs text-emerald-700 font-medium">Verified</span>
                    )}
                  </td>
                  {canEditSkills && (
                    <td className="px-4 py-3 text-right flex items-center justify-end gap-2">
                      {sk.reassessmentRequested && hasRole('ADMIN', 'RESOURCE_MANAGER') && (
                        <button
                          onClick={() => handleVerifyReassessment(sk.skillId, Math.min(5, sk.proficiencyLevel + 1))}
                          className="text-xs px-2 py-1 bg-emerald-600 text-white rounded hover:bg-emerald-700 flex items-center gap-1"
                        >
                          <CheckCircle className="w-3.5 h-3.5" /> Verify +1
                        </button>
                      )}
                      <button onClick={() => handleRemoveSkill(sk.skillId)} className="text-red-600 hover:text-red-800 p-1">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bench History */}
      <div className="bg-white rounded-xl border border-slate-200 p-6">
        <h3 className="text-lg font-semibold text-slate-900 mb-3">Bench &amp; Allocation History</h3>
        {benchHistory.length === 0 ? (
          <p className="text-sm text-slate-500">No bench transitions recorded yet.</p>
        ) : (
          <div className="space-y-2">
            {benchHistory.map((h) => (
              <div key={h.id} className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
                <div>
                  <span className="font-semibold text-slate-900">{h.statusFrom || 'START'} → {h.statusTo}</span>
                  <span className="text-slate-500 ml-2">{h.notes}</span>
                </div>
                <div className="text-slate-500">{h.startDate} {h.durationDays > 0 ? `(${h.durationDays} days)` : ''}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

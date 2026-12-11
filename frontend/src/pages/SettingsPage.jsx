import { useEffect, useState } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Save, UserCheck } from 'lucide-react';

export default function SettingsPage() {
  const { user, hasRole } = useAuth();
  const { addToast } = useToast();
  const isAdmin = hasRole('ADMIN');
  const isRm = user?.role === 'RESOURCE_MANAGER';

  const [configs, setConfigs] = useState([]);
  const [loading, setLoading] = useState(isAdmin || isRm);

  useEffect(() => {
    if (!isAdmin && !isRm) {
      setLoading(false);
      return;
    }
    api.get('/config')
      .then((res) => setConfigs(res.data))
      .catch(() => addToast('Failed to load settings', 'error'))
      .finally(() => setLoading(false));
  }, [isAdmin, isRm, addToast]);

  const handleSave = async (cfg) => {
    try {
      await api.put('/config', {
        configKey: cfg.configKey,
        configValue: cfg.configValue,
        description: cfg.description,
      });
      addToast(`Saved ${cfg.configKey}`);
    } catch {
      addToast('Failed to save configuration', 'error');
    }
  };

  if (loading) return <div className="py-10 text-center text-sm text-slate-500">Loading settings...</div>;

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">
          {isAdmin ? 'System Threshold Configuration' : 'Workspace Settings & Profile'}
        </h2>
        <p className="text-sm text-slate-500">
          {isAdmin
            ? 'Configure bench-risk day limits and matching engine classification thresholds'
            : 'Your workspace profile, role permissions, and active platform policies'}
        </p>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-5 flex items-center gap-4">
        <div className="p-3 rounded-xl bg-indigo-50 text-indigo-700">
          <UserCheck className="w-6 h-6" />
        </div>
        <div>
          <div className="text-lg font-bold text-slate-900">{user?.fullName}</div>
          <div className="text-sm text-slate-500">{user?.email}</div>
          <div className="text-xs font-semibold text-indigo-700 mt-1">Role: {user?.role?.replace(/_/g, ' ')}</div>
        </div>
      </div>

      {(isAdmin || isRm) && (
        <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-200">
          {configs.map((cfg, idx) => (
            <div key={cfg.configKey} className="p-4 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="font-mono text-sm font-semibold text-slate-900">{cfg.configKey}</div>
                <div className="text-xs text-slate-500">{cfg.description}</div>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  disabled={!isAdmin}
                  value={cfg.configValue}
                  onChange={(e) => {
                    const next = [...configs];
                    next[idx] = { ...cfg, configValue: e.target.value };
                    setConfigs(next);
                  }}
                  className="w-24 px-3 py-1.5 border border-slate-300 rounded-lg text-sm text-center font-semibold disabled:bg-slate-100"
                />
                {isAdmin && (
                  <button
                    onClick={() => handleSave(cfg)}
                    className="flex items-center gap-1 px-3 py-1.5 bg-indigo-700 text-white text-xs font-semibold rounded-lg hover:bg-indigo-800"
                  >
                    <Save className="w-3.5 h-3.5" /> Save
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

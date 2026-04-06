import React, { useState, useEffect, useCallback } from 'react';
import { Bell, Check, X, Settings as SettingsIcon, AlertCircle, Info, ShieldAlert, TrendingUp } from 'lucide-react';
import { alertService } from '../services/alertService';
import Card from '../components/common/Card';
import Button from '../components/common/Button';
import PageHeader from '../components/layout/PageHeader';
import { useToast } from '../context/ToastContext';

const Alerts = () => {
  const [activeTab, setActiveTab] = useState('notifications');
  const [loading, setLoading] = useState(true);
  const [alerts, setAlerts] = useState([]);
  const [preferences, setPreferences] = useState(null);
  const { showToast } = useToast();

  const fetchAlerts = useCallback(async () => {
    setLoading(true);
    try {
      const data = await alertService.getAlerts();
      setAlerts(data.data);
    } catch (err) {
      showToast('Failed to load alerts', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  const fetchPreferences = useCallback(async () => {
    try {
      const data = await alertService.getPreferences();
      setPreferences(data);
    } catch (err) {
      showToast('Failed to load alert preferences', 'error');
    }
  }, [showToast]);

  useEffect(() => {
    if (activeTab === 'notifications') {
      fetchAlerts();
    } else {
      fetchPreferences();
    }
  }, [activeTab, fetchAlerts, fetchPreferences]);

  const handleMarkRead = async (id) => {
    try {
      await alertService.markRead(id);
      setAlerts(prev => prev.map(a => a.id === id ? { ...a, status: 'READ' } : a));
      showToast('Alert marked as read');
    } catch (err) {
      showToast('Failed to mark read', 'error');
    }
  };

  const handleDismiss = async (id) => {
    try {
      await alertService.dismissAlert(id);
      setAlerts(prev => prev.filter(a => a.id !== id));
      showToast('Alert dismissed');
    } catch (err) {
      showToast('Failed to dismiss alert', 'error');
    }
  };

  const handlePrefChange = (key, value) => {
    setPreferences(prev => ({ ...prev, [key]: value }));
  };

  const savePreferences = async () => {
    try {
      await alertService.updatePreferences(preferences);
      showToast('Preferences saved');
    } catch (err) {
      showToast('Failed to save preferences', 'error');
    }
  };

  return (
    <div className="flex flex-col gap-8">
      <PageHeader 
        title="System Logs" 
        subtitle="Real-time heuristics and automated archive alerts."
        actions={
          <div className="flex bg-surface-highest/50 p-1.5 rounded-xl border border-white/5">
            <button
              className={`px-6 py-2 text-xs font-black uppercase tracking-widest rounded-lg transition-all ${activeTab === 'notifications' ? 'bg-primary text-bg shadow-lg shadow-primary/20' : 'text-on-surface-variant hover:text-on-surface'}`}
              onClick={() => setActiveTab('notifications')}
            >
              Insights
            </button>
            <button
              className={`px-6 py-2 text-xs font-black uppercase tracking-widest rounded-lg transition-all ${activeTab === 'preferences' ? 'bg-primary text-bg shadow-lg shadow-primary/20' : 'text-on-surface-variant hover:text-on-surface'}`}
              onClick={() => setActiveTab('preferences')}
            >
              Protocols
            </button>
          </div>
        }
      />

      {activeTab === 'notifications' ? (
        <NotificationsTab
          loading={loading}
          alerts={alerts}
          onMarkRead={handleMarkRead}
          onDismiss={handleDismiss}
        />
      ) : (
        <PreferencesTab
          preferences={preferences}
          onPrefChange={handlePrefChange}
          onSave={savePreferences}
        />
      )}
    </div>
  );
};

const NotificationsTab = ({ loading, alerts, onMarkRead, onDismiss }) => {
  if (loading) return <div className="p-20 text-center text-on-surface-variant animate-pulse font-bold tracking-widest uppercase">Querying Insights...</div>;

  if (alerts.length === 0) {
    return (
      <Card className="p-20 flex flex-col items-center">
        <Bell size={64} className="text-on-surface-variant opacity-10 mb-6" />
        <h3 className="text-2xl font-black text-on-surface">System Optimal</h3>
        <p className="text-on-surface-variant font-medium">All recorded heuristics are currently within nominal limits.</p>
      </Card>
    );
  }

  const getTypeStyle = (type) => {
    switch (type) {
      case 'BUDGET_EXCEEDED': return { icon: <ShieldAlert size={20} />, color: 'text-danger', bg: 'bg-danger/10', glow: 'shadow-[0_0_15px_rgba(255,178,183,0.2)]' };
      case 'BUDGET_WARNING': return { icon: <AlertCircle size={20} />, color: 'text-warning', bg: 'bg-warning/10', glow: 'shadow-[0_0_15px_rgba(245,158,11,0.2)]' };
      case 'LOW_BALANCE': return { icon: <AlertCircle size={20} />, color: 'text-danger', bg: 'bg-danger/10', glow: 'shadow-[0_0_15px_rgba(255,178,183,0.2)]' };
      case 'ANOMALY_DETECTED': return { icon: <ShieldAlert size={20} />, color: 'text-primary', bg: 'bg-primary/10', glow: 'shadow-[0_0_15px_rgba(74,142,255,0.2)]' };
      case 'UPCOMING_BILL': return { icon: <Clock size={20} />, color: 'text-primary', bg: 'bg-primary/10', glow: 'shadow-[0_0_15px_rgba(74,142,255,0.2)]' };
      case 'SAVINGS_GOAL_MET': return { icon: <TrendingUp size={20} />, color: 'text-success', bg: 'bg-success/10', glow: 'shadow-[0_0_15px_rgba(78,222,163,0.2)]' };
      default: return { icon: <Info size={20} />, color: 'text-on-surface-variant', bg: 'bg-white/5', glow: '' };
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {alerts.map(alert => {
        const style = getTypeStyle(alert.type);
        const isUnread = alert.status === 'UNREAD';

        return (
          <Card key={alert.id} className={`group transition-all relative overflow-hidden ${isUnread ? 'ring-1 ring-primary/30' : 'opacity-50 grayscale-[0.3]'}`}>
            <div className="absolute top-0 right-0 p-8 opacity-5 group-hover:opacity-10 transition-opacity pointer-events-none">
              <ShieldAlert size={120} />
            </div>
            <div className="flex gap-6 items-start relative z-10">
              <div className={`p-4 rounded-2xl ${style.bg} ${style.color} ${style.glow} shrink-0 border border-white/5`}>
                {style.icon}
              </div>
              <div className="flex-1 pt-1">
                <div className="flex flex-col sm:flex-row justify-between items-start gap-2">
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant opacity-60 mb-1 block">
                      {alert.type.replace('_', ' ')}
                    </span>
                    <p className={`text-lg font-black tracking-tight leading-tight ${isUnread ? 'text-on-surface' : 'text-on-surface-variant'}`}>
                      {alert.message}
                    </p>
                  </div>
                  <span className="text-[10px] font-bold text-on-surface-variant opacity-40 whitespace-nowrap pt-1">
                    {new Date(alert.createdAt).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                <div className="flex gap-6 mt-6">
                  {isUnread && (
                    <button
                      className="text-[10px] font-black uppercase tracking-[0.2em] text-primary flex items-center gap-2 hover:brightness-125 transition-all group/btn"
                      onClick={() => onMarkRead(alert.id)}
                    >
                      <Check size={14} className="group-hover/btn:scale-125 transition-transform" /> Acknowledge
                    </button>
                  )}
                  <button
                    className="text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant flex items-center gap-2 hover:text-danger transition-all group/btn2"
                    onClick={() => onDismiss(alert.id)}
                  >
                    <X size={14} className="group-hover/btn2:rotate-90 transition-transform" /> Purge
                  </button>
                </div>
              </div>
            </div>
          </Card>
        );
      })}
    </div>
  );
};

const PreferencesTab = ({ preferences, onPrefChange, onSave }) => {
  if (!preferences) return <div className="p-20 text-center text-on-surface-variant animate-pulse font-bold tracking-widest uppercase">Decryption Protocols...</div>;

  const prefItems = [
    { key: 'budgetExceeded', label: 'Magnitude Violation', desc: 'Alert when category flow exceeds defined targets.' },
    { key: 'budgetWarning', label: 'Threshold Proximity', desc: 'Pre-emptive alert at 80% boundary consumption.' },
    { key: 'lowBalance', label: 'Liquidity Deficiency', desc: 'Critical notice on resource depletion.' },
    { key: 'anomalyDetected', label: 'Heuristic Drift', desc: 'Notification for unpredictable financial trajectories.' },
    { key: 'upcomingBill', label: 'Recurring Drain', desc: 'Temporal alerts for automated resource extraction.' },
    { key: 'savingsGoal', label: 'Milestone Sync', desc: 'Signals for secondary target achievement.' },
    { key: 'sharedExpenseUpdate', label: 'External Contribution', desc: 'Sync alerts for multi-user ledger updates.' }
  ];

  return (
    <Card className="p-0 overflow-hidden">
      <div className="p-8 border-b border-white/5">
        <h3 className="text-xl font-black text-on-surface">Insight Protocols</h3>
        <p className="text-on-surface-variant font-medium text-sm mt-1">Configure automated surveillance and alert triggers.</p>
      </div>
      <div className="flex flex-col">
        <div className="divide-y divide-white/5">
          {prefItems.map(item => (
            <div key={item.key} className="flex justify-between items-center py-6 px-8 hover:bg-white/2 transition-colors">
              <div>
                <p className="text-sm font-black text-on-surface uppercase tracking-wider">{item.label}</p>
                <p className="text-xs text-on-surface-variant font-medium mt-0.5">{item.desc}</p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  className="sr-only peer"
                  checked={preferences[item.key]}
                  onChange={e => onPrefChange(item.key, e.target.checked)}
                />
                <div className="w-11 h-6 bg-surface-highest rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-bg after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-on-surface-variant after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary after:shadow-lg"></div>
              </label>
            </div>
          ))}
        </div>
        <div className="p-8 bg-white/3 flex justify-end">
          <Button onClick={onSave}>Save Protocols</Button>
        </div>
      </div>
    </Card>
  );
};


export default Alerts;

import React, { useState, useEffect, useCallback } from 'react';
import { Plus, Edit2, Trash2, TrendingUp, TrendingDown, Clock } from 'lucide-react';
import { budgetService } from '../services/budgetService';
import Card from '../components/common/Card';
import Button from '../components/common/Button';
import ProgressBar from '../components/common/ProgressBar';
import Modal from '../components/common/Modal';
import Input from '../components/common/Input';
import ConfirmDialog from '../components/common/ConfirmDialog';
import PageHeader from '../components/layout/PageHeader';
import { useToast } from '../context/ToastContext';

const Budgets = () => {
  const [loading, setLoading] = useState(true);
  const [budgets, setBudgets] = useState([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState(null);
  const [deactivatingId, setDeactivatingId] = useState(null);

  const { showToast } = useToast();

  const fetchBudgets = useCallback(async () => {
    setLoading(true);
    try {
      const data = await budgetService.getBudgets();
      setBudgets(data);
    } catch (err) {
      showToast('Failed to load budgets', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchBudgets();
  }, [fetchBudgets]);

  const handleSave = async (formData) => {
    try {
      if (editingBudget) {
        await budgetService.updateBudget(editingBudget.id, formData);
        showToast('Budget updated');
      } else {
        await budgetService.createBudget(formData);
        showToast('Budget created');
      }
      setIsModalOpen(false);
      setEditingBudget(null);
      fetchBudgets();
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to save budget', 'error');
    }
  };

  const handleDeactivate = async (mode) => {
    try {
      await budgetService.deactivateBudget(deactivatingId, mode);
      showToast(mode === 'purge' ? 'Budget permanently deleted' : 'Budget archived');
      setDeactivatingId(null);
      fetchBudgets();
    } catch (err) {
      showToast(`Failed to ${mode} budget`, 'error');
    }
  };

  const activeBudgets = budgets.filter(b => b.isActive);
  const inactiveBudgets = budgets.filter(b => !b.isActive);

  return (
    <div className="flex flex-col gap-8">
      <PageHeader 
        title="Allocation Targets" 
        subtitle="Strategic boundaries for category-wise resource flow."
        actions={
          <Button icon={Plus} onClick={() => { setEditingBudget(null); setIsModalOpen(true); }}>
            New Target
          </Button>
        }
      />

      {loading ? (
        <div className="p-20 text-center text-on-surface-variant animate-pulse font-bold tracking-widest uppercase">Syncing Boundaries...</div>
      ) : (
        <>
          {/* Active Budgets Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-8">
            {activeBudgets.map(budget => (
              <BudgetCard
                key={budget.id}
                budget={budget}
                onEdit={() => { setEditingBudget(budget); setIsModalOpen(true); }}
                onDeactivate={() => setDeactivatingId(budget.id)}
              />
            ))}
          </div>

          {activeBudgets.length === 0 && (
            <div className="p-20 text-center bg-white/5 rounded-3xl border border-dashed border-white/10 group hover:border-primary/40 transition-colors">
              <TrendingUp size={64} className="mx-auto mb-6 text-on-surface-variant opacity-20 group-hover:opacity-40 transition-opacity" />
              <h3 className="text-2xl font-black text-on-surface">No active boundaries</h3>
              <p className="text-on-surface-variant font-medium mb-8 max-w-sm mx-auto">Define your first allocation target to activate real-time resource tracking.</p>
              <Button icon={Plus} onClick={() => setIsModalOpen(true)}>Initialize First Target</Button>
            </div>
          )}

          {/* Inactive/History Section */}
          {inactiveBudgets.length > 0 && (
            <div className="mt-12">
              <div className="flex items-center gap-3 mb-8 opacity-60">
                <div className="h-[1px] flex-1 bg-white/10" />
                <h2 className="text-xs font-black uppercase tracking-[0.3em] text-on-surface-variant flex items-center gap-2">
                  <Clock size={16} />
                  Archived Boundaries
                </h2>
                <div className="h-[1px] flex-1 bg-white/10" />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-8 opacity-40 grayscale pointer-events-none">
                {inactiveBudgets.map(budget => (
                  <BudgetCard
                    key={budget.id}
                    budget={budget}
                    readOnly
                  />
                ))}
              </div>
            </div>
          )}
        </>
      )}

      <BudgetModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={handleSave}
        initialData={editingBudget}
      />

      <Modal
        isOpen={!!deactivatingId}
        onClose={() => setDeactivatingId(null)}
        title="Remove Boundary?"
        size="sm"
        footer={
          <div className="flex flex-col sm:flex-row gap-3 w-full">
            <Button variant="secondary" className="flex-1" onClick={() => setDeactivatingId(null)}>Cancel</Button>
            <Button variant="secondary" className="flex-1 border-warning/20 text-warning hover:bg-warning/10" onClick={() => handleDeactivate('archive')}>Archive</Button>
            <Button variant="danger" className="flex-1" onClick={() => handleDeactivate('purge')}>Permanent Delete</Button>
          </div>
        }
      >
        <p className="text-on-surface-variant text-sm font-medium leading-relaxed">
          Choose how to handle this allocation target. <span className="text-warning">Archived</span> targets can still be viewed in history, while <span className="text-danger">Permanent Delete</span> will purge the record entirely.
        </p>
      </Modal>
    </div>
  );
};

const BudgetCard = ({ budget, onEdit, onDeactivate, readOnly = false }) => {
  const percentage = Math.round((budget.currentSpending / budget.amountLimit) * 100);
  const remaining = budget.amountLimit - budget.currentSpending;
  const isOver = remaining < 0;

  return (
    <Card className="flex flex-col gap-6 relative group overflow-hidden">
      <div className="flex justify-between items-start z-10">
        <div>
          <span className="px-3 py-1 bg-surface-highest text-primary rounded-full text-[10px] font-black uppercase tracking-widest border border-white/5">
            {budget.category}
          </span>
          <h3 className="mt-4 text-3xl font-black text-on-surface tracking-tight">₹{budget.amountLimit.toLocaleString()}</h3>
        </div>
        {!readOnly && (
          <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
            <button className="p-2 bg-surface-highest/80 text-on-surface-variant hover:text-primary hover:bg-surface-bright rounded-lg border border-white/5 transition-all" onClick={onEdit}>
              <Edit2 size={16} />
            </button>
            <button className="p-2 bg-surface-highest/80 text-on-surface-variant hover:text-danger hover:bg-surface-bright rounded-lg border border-white/5 transition-all" onClick={onDeactivate}>
              <Trash2 size={16} />
            </button>
          </div>
        )}
      </div>

      <ProgressBar
        value={budget.currentSpending}
        max={budget.amountLimit}
        showPercentage={false}
      />

      <div className="flex justify-between items-end mt-2 z-10">
        <div className="flex flex-col">
          <span className="text-[10px] font-black uppercase tracking-[0.15em] text-on-surface-variant opacity-60">Utilized</span>
          <span className="text-lg font-black text-on-surface">₹{budget.currentSpending.toLocaleString()}</span>
        </div>
        <div className="flex flex-col items-end">
          <span className="text-[10px] font-black uppercase tracking-[0.15em] text-on-surface-variant opacity-60">
            {isOver ? 'Surplus' : 'Remaining'}
          </span>
          <span className={`text-lg font-black ${isOver ? 'text-danger' : 'text-success'}`}>
            ₹{Math.abs(remaining).toLocaleString()}
          </span>
        </div>
      </div>
    </Card>
  );
};

const BudgetModal = ({ isOpen, onClose, onSave, initialData }) => {
  const [formData, setFormData] = useState({
    category: 'OTHER',
    amountLimit: '',
    period: 'MONTHLY'
  });

  useEffect(() => {
    if (initialData) {
      setFormData({
        category: initialData.category,
        amountLimit: initialData.amountLimit,
        period: initialData.period
      });
    } else {
      setFormData({
        category: 'OTHER',
        amountLimit: '',
        period: 'MONTHLY'
      });
    }
  }, [initialData, isOpen]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.amountLimit) return;
    onSave({
      ...formData,
      amountLimit: parseFloat(formData.amountLimit)
    });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={initialData ? 'Refine Target' : 'New Boundary'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Discard</Button>
          <Button onClick={handleSubmit}>Commit Target</Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-6">
        <Input
          label="Classification"
          placeholder="e.g. Groceries, Tech, Hobbies..."
          required
          value={formData.category}
          onChange={e => setFormData(prev => ({ ...prev, category: e.target.value.toUpperCase() }))}
          disabled={!!initialData}
        />

        <Input
          label="Limit Magnitude"
          type="number"
          step="0.01"
          required
          placeholder="0.00"
          value={formData.amountLimit}
          onChange={e => setFormData(prev => ({ ...prev, amountLimit: e.target.value }))}
        />

        <div className="flex flex-col gap-2">
          <label className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant">Cycle Period</label>
          <select
            className="input"
            value={formData.period}
            onChange={e => setFormData(prev => ({ ...prev, period: e.target.value }))}
          >
            <option value="MONTHLY">Monthly</option>
            <option value="WEEKLY">Weekly</option>
            <option value="YEARLY">Yearly</option>
          </select>
        </div>
      </form>
    </Modal>
  );
};

export default Budgets;

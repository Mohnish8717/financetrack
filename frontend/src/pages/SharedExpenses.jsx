import React, { useState, useEffect, useCallback } from 'react';
import { Split, ArrowDownRight, Check, Plus, User } from 'lucide-react';
import { sharedExpenseService } from '../services/sharedExpenseService';
import { userService } from '../services/userService';
import Card from '../components/common/Card';
import Button from '../components/common/Button';
import Modal from '../components/common/Modal';
import Input from '../components/common/Input';
import PageHeader from '../components/layout/PageHeader';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';

const SharedExpenses = () => {
  const [loading, setLoading] = useState(true);
  const [expenses, setExpenses] = useState([]);
  const [balances, setBalances] = useState([]);
  const [settlements, setSettlements] = useState([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [familyMembers, setFamilyMembers] = useState([]);
  const { showToast } = useToast();
  const { user: currentUser } = useAuth();

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [expRes, balRes, setRes, membersRes] = await Promise.all([
        sharedExpenseService.getSharedExpenses(),
        sharedExpenseService.getBalances(),
        sharedExpenseService.getSettlements(),
        userService.getFamilyMembers(),
      ]);
      setExpenses(expRes);
      setBalances(balRes);
      setSettlements(setRes);
      setFamilyMembers(membersRes);
    } catch (err) {
      showToast('Failed to load shared expense data', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleSave = async (formData) => {
    try {
      await sharedExpenseService.createSharedExpense(formData);
      showToast('Shared expense split created');
      setIsModalOpen(false);
      fetchData();
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to create shared expense', 'error');
    }
  };

  const handlePay = async (id) => {
    try {
      await sharedExpenseService.paySettlement(id);
      showToast('Settlement marked as paid');
      fetchData();
    } catch (err) {
      showToast('Failed to mark settlement as paid', 'error');
    }
  };

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Synchronized Ledger"
        subtitle="Collaborative resource allocation and cross-entity settlements."
        actions={
          <Button icon={Plus} onClick={() => setIsModalOpen(true)}>Initialize Split</Button>
        }
      />

      {/* Balances Section */}
      {balances.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {balances.map((bal, i) => (
            <Card key={i} className="flex flex-col gap-4 group relative overflow-hidden">
              <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity pointer-events-none">
                <Split size={60} />
              </div>
              <div className="z-10">
                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant opacity-60">Outstanding Balance</p>
                <p className="text-sm font-bold text-on-surface mt-1">
                  <span className="text-primary">{bal.from?.name}</span>
                  <span className="mx-2 opacity-30">→</span>
                  <span className="text-success">{bal.to?.name}</span>
                </p>
              </div>
              <div className="flex items-center gap-4 z-10">
                <h2 className="text-3xl font-black tracking-tight text-danger">
                  ₹{bal.amount?.toLocaleString()}
                </h2>
                <div className="p-3 bg-danger/10 text-danger rounded-xl border border-danger/20">
                  <ArrowDownRight size={20} />
                </div>
              </div>
              <span className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant opacity-40 z-10">
                Outstanding Liability
              </span>
            </Card>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
        {/* Pending Settlements */}
        <Card className="flex flex-col p-10 overflow-hidden">
          <div className="mb-8">
            <h3 className="text-xl font-black text-on-surface uppercase tracking-wider">Pending Settlements</h3>
            <p className="text-xs text-on-surface-variant font-medium mt-1">Cross-entity resource reconciliations.</p>
          </div>
          <div className="flex flex-col gap-6">
            {settlements.filter(s => s.status === 'PENDING').map(s => (
              <div key={s.id} className="flex flex-col sm:flex-row justify-between items-center p-6 bg-surface-highest/50 rounded-2xl border border-white/5 group hover:bg-surface-highest transition-colors">
                <div className="mb-4 sm:mb-0">
                  <p className="text-sm font-medium text-on-surface">
                    <span className="font-black text-primary uppercase">{s.debtorName}</span>
                    <span className="mx-2 opacity-30">→</span>
                    <span className="font-black text-on-surface uppercase tracking-tight">₹{s.amount?.toLocaleString()}</span>
                    <span className="mx-2 opacity-30">→</span>
                    <span className="font-black text-success uppercase">{s.creditorName}</span>
                  </p>
                </div>
                <Button size="sm" variant="success" icon={Check} onClick={() => handlePay(s.id)}>Resolve</Button>
              </div>
            ))}
            {settlements.filter(s => s.status === 'PENDING').length === 0 && (
              <div className="text-center py-12">
                <Check size={48} className="mx-auto mb-4 text-on-surface-variant opacity-10" />
                <p className="text-xs font-black uppercase tracking-widest text-on-surface-variant opacity-40">All settlements reconciled</p>
              </div>
            )}
          </div>
        </Card>

        {/* Sync Log */}
        <Card className="flex flex-col p-10 overflow-hidden">
          <div className="mb-8">
            <h3 className="text-xl font-black text-on-surface uppercase tracking-wider">Sync Log</h3>
            <p className="text-xs text-on-surface-variant font-medium mt-1">History of collaborative resource splits.</p>
          </div>
          <div className="flex flex-col gap-6">
            {expenses.length === 0 && !loading && (
              <div className="text-center py-12">
                <Split size={48} className="mx-auto mb-4 text-on-surface-variant opacity-10" />
                <p className="text-xs font-black uppercase tracking-widest text-on-surface-variant opacity-40">No shared expenses recorded</p>
              </div>
            )}
            {expenses.slice(0, 7).map(exp => (
              <div key={exp.id} className="flex justify-between items-start border-t border-white/5 pt-6 first:border-0 first:pt-0 group">
                <div>
                  <p className="font-black text-on-surface tracking-tight group-hover:text-primary transition-colors">{exp.description}</p>
                  <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant opacity-40 mt-1">
                    {new Date(exp.date || exp.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                  </p>
                  <p className="text-xs text-on-surface-variant mt-0.5 flex items-center gap-1">
                    <User size={10} className="opacity-40" />
                    Paid by: <span className="font-bold text-primary ml-1">{exp.payerName || 'Unknown'}</span>
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-lg font-black text-on-surface">₹{exp.amount?.toLocaleString()}</p>
                  <p className="text-[10px] font-black tracking-tighter text-primary uppercase mt-1">
                    {exp.splitType} split
                  </p>
                  <p className={`text-[10px] font-black uppercase mt-1 ${exp.isSettled ? 'text-success' : 'text-warning'}`}>
                    {exp.isSettled ? '✓ Settled' : '⏳ Pending'}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <SharedExpenseModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={handleSave}
        familyMembers={familyMembers}
        currentUser={currentUser}
      />
    </div>
  );
};

const SharedExpenseModal = ({ isOpen, onClose, onSave, familyMembers, currentUser }) => {
  const [formData, setFormData] = useState({
    amount: '',
    description: '',
    category: 'GROCERIES',
    date: new Date().toISOString().split('T')[0],
    splitType: 'EQUAL',
    paidByUserId: '',
    participants: [],
  });

  // When modal opens or members change, pre-select all members and default paidBy to current user
  useEffect(() => {
    if (isOpen && familyMembers.length > 0) {
      setFormData(prev => ({
        ...prev,
        paidByUserId: currentUser?.id || familyMembers[0]?.id || '',
        participants: familyMembers.map(m => m.id),
      }));
    }
    if (!isOpen) {
      setFormData({
        amount: '',
        description: '',
        category: 'GROCERIES',
        date: new Date().toISOString().split('T')[0],
        splitType: 'EQUAL',
        paidByUserId: '',
        participants: [],
      });
    }
  }, [isOpen, familyMembers, currentUser]);

  const toggleParticipant = (userId) => {
    setFormData(prev => {
      const already = prev.participants.includes(userId);
      return {
        ...prev,
        participants: already
          ? prev.participants.filter(id => id !== userId)
          : [...prev.participants, userId],
      };
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.amount || formData.participants.length < 2) return;
    onSave({
      amount: parseFloat(formData.amount),
      description: formData.description,
      category: formData.category,
      date: formData.date,
      splitType: formData.splitType,
      paidByUserId: formData.paidByUserId,
      participants: formData.participants.map(id => ({ userId: id })),
    });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Initialize Flow Split"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Abort</Button>
          <Button onClick={handleSubmit} disabled={!formData.amount || formData.participants.length < 2}>
            Synchronize Split
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <div className="grid grid-cols-2 gap-4">
          <Input
            label="Amount"
            type="number"
            step="0.01"
            required
            placeholder="0.00"
            value={formData.amount}
            onChange={e => setFormData(prev => ({ ...prev, amount: e.target.value }))}
          />
          <Input
            label="Date"
            type="date"
            value={formData.date}
            onChange={e => setFormData(prev => ({ ...prev, date: e.target.value }))}
          />
        </div>

        <Input
          label="Description"
          required
          placeholder="e.g. Monthly groceries, Electricity bill..."
          value={formData.description}
          onChange={e => setFormData(prev => ({ ...prev, description: e.target.value }))}
        />

        <div className="grid grid-cols-2 gap-4">
          <div className="flex flex-col gap-2">
            <label className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant">Category</label>
            <select
              className="input"
              value={formData.category}
              onChange={e => setFormData(prev => ({ ...prev, category: e.target.value }))}
            >
              <option value="GROCERIES">Groceries</option>
              <option value="UTILITIES">Utilities</option>
              <option value="RENT">Rent</option>
              <option value="ENTERTAINMENT">Entertainment</option>
              <option value="OTHER">Other</option>
            </select>
          </div>
          <div className="flex flex-col gap-2">
            <label className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant">Split Type</label>
            <select
              className="input"
              value={formData.splitType}
              onChange={e => setFormData(prev => ({ ...prev, splitType: e.target.value }))}
            >
              <option value="EQUAL">Equal Split</option>
              <option value="PROPORTIONAL">Proportional</option>
            </select>
          </div>
        </div>

        {/* Who Paid */}
        <div className="flex flex-col gap-2">
          <label className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant">Who Paid?</label>
          <select
            className="input"
            value={formData.paidByUserId}
            onChange={e => setFormData(prev => ({ ...prev, paidByUserId: e.target.value }))}
          >
            {familyMembers.map(m => (
              <option key={m.id} value={m.id}>
                {m.firstName} {m.lastName}{m.id === currentUser?.id ? ' (you)' : ''}
              </option>
            ))}
          </select>
        </div>

        {/* Participants */}
        <div className="flex flex-col gap-2">
          <label className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant">
            Split Between ({formData.participants.length} selected)
          </label>
          <div className="bg-surface-highest/50 rounded-xl border border-white/5 divide-y divide-white/5 max-h-44 overflow-y-auto">
            {familyMembers.map(m => {
              const isSelected = formData.participants.includes(m.id);
              return (
                <label
                  key={m.id}
                  className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-white/5 transition-colors"
                >
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => toggleParticipant(m.id)}
                    className="accent-primary w-4 h-4 shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-on-surface truncate">{m.firstName} {m.lastName}</p>
                    <p className="text-[10px] text-on-surface-variant opacity-60">{m.role}</p>
                  </div>
                  {m.id === formData.paidByUserId && (
                    <span className="text-[10px] font-black text-primary uppercase tracking-wider shrink-0">Payer</span>
                  )}
                </label>
              );
            })}
          </div>
          {formData.participants.length < 2 && (
            <p className="text-xs text-danger font-bold">Select at least 2 participants to split</p>
          )}
        </div>
      </form>
    </Modal>
  );
};

export default SharedExpenses;

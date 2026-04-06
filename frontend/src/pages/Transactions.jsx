import React, { useState, useEffect, useCallback } from 'react';
import { Plus, Filter, Search, Download, Edit2, Trash2, ChevronLeft, ChevronRight } from 'lucide-react';
import { transactionService } from '../services/transactionService';
import { budgetService } from '../services/budgetService';
import Card from '../components/common/Card';
import Button from '../components/common/Button';
import Input from '../components/common/Input';
import Modal from '../components/common/Modal';
import ConfirmDialog from '../components/common/ConfirmDialog';
import PageHeader from '../components/layout/PageHeader';
import { useToast } from '../context/ToastContext';

const Transactions = () => {
  const [loading, setLoading] = useState(true);
  const [transactions, setTransactions] = useState([]);
  const [total, setTotal] = useState(0);
  const [budgets, setBudgets] = useState([]);
  const [filters, setFilters] = useState({
    page: 1,
    limit: 15,
    sortBy: 'date',
    sortOrder: 'DESC',
    category: '',
    type: '',
    search: ''
  });

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const { showToast } = useToast();

  const fetchTransactions = useCallback(async () => {
    setLoading(true);
    try {
      const data = await transactionService.getTransactions(filters);
      setTransactions(data.data);
      setTotal(data.total);
    } catch (err) {
      showToast('Failed to load transactions', 'error');
    } finally {
      setLoading(false);
    }
  }, [filters, showToast]);

  const fetchBudgets = useCallback(async () => {
    try {
      const data = await budgetService.getBudgets();
      setBudgets(data);
    } catch (err) {
      console.error('Failed to fetch budgets', err);
    }
  }, []);

  useEffect(() => {
    fetchTransactions();
    fetchBudgets();
  }, [fetchTransactions, fetchBudgets]);

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters(prev => ({ ...prev, [name]: value, page: 1 }));
  };

  const handleDelete = async () => {
    try {
      await transactionService.deleteTransaction(deletingId);
      showToast('Transaction deleted successfully');
      setDeletingId(null);
      fetchTransactions();
    } catch (err) {
      showToast('Failed to delete transaction', 'error');
    }
  };

  const handleSave = async (formData) => {
    try {
      if (editingTransaction) {
        await transactionService.updateTransaction(editingTransaction.id, formData);
        showToast('Transaction updated');
      } else {
        await transactionService.createTransaction(formData);
        showToast('Transaction created');
      }
      setIsModalOpen(false);
      setEditingTransaction(null);
      fetchTransactions();
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to save transaction', 'error');
    }
  };

  const handleImport = async (file) => {
    const formData = new FormData();
    formData.append('file', file);
    try {
      await transactionService.importTransactions(formData);
      showToast('Transactions imported successfully');
      setIsImportOpen(false);
      fetchTransactions();
    } catch (err) {
      showToast('Failed to import transactions', 'error');
    }
  };

  const activeCategories = Array.from(new Set([
    ...budgets.filter(b => b.isActive).map(b => b.category),
    'MISCELLANEOUS'
  ])).sort();

  return (
    <div className="flex flex-col gap-8">
      <PageHeader 
        title="Vault Ledger" 
        subtitle="Archive of all recorded financial movements."
        actions={
          <>
            <Button variant="secondary" icon={Download} onClick={() => setIsImportOpen(true)}>
              Import
            </Button>
            <Button icon={Plus} onClick={() => { setEditingTransaction(null); setIsModalOpen(true); }}>
              Add Entry
            </Button>
          </>
        }
      />

      <Card className="p-0 overflow-hidden">
        {/* Filters Section */}
        <div className="p-6 bg-white/5 border-b border-white/5">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <Input
              placeholder="Search descriptions..."
              name="search"
              value={filters.search}
              onChange={handleFilterChange}
              icon={Search}
            />
            <div className="flex flex-col gap-2">
              <label className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant">Category</label>
              <select
                name="category"
                className="input"
                value={filters.category}
                onChange={handleFilterChange}
              >
                <option value="">All Streams</option>
                {activeCategories.map(cat => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-2">
              <label className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant">Type</label>
              <select
                name="type"
                className="input"
                value={filters.type}
                onChange={handleFilterChange}
              >
                <option value="">All Flow</option>
                <option value="EXPENSE">Outflow</option>
                <option value="INCOME">Inflow</option>
              </select>
            </div>
            <div className="flex flex-col gap-2">
              <label className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant">Arrangement</label>
              <select
                name="sortBy"
                className="input"
                value={filters.sortBy}
                onChange={handleFilterChange}
              >
                <option value="date">Cronological</option>
                <option value="amount">Magnitude</option>
              </select>
            </div>
          </div>
        </div>

        {/* Table Section */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="text-on-surface-variant text-[10px] uppercase font-black tracking-widest bg-white/3">
                <th className="py-5 px-6">Entry Date</th>
                <th className="py-5 px-6">Description</th>
                <th className="py-5 px-6">Domain</th>
                <th className="py-5 px-6">Responsible</th>
                <th className="py-5 px-6 text-right">Magnitude</th>
                <th className="py-5 px-6 text-right">Control</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {loading ? (
                <tr><td colSpan="6" className="py-20 text-center text-on-surface-variant animate-pulse font-bold tracking-widest">QUERYING LEDGER...</td></tr>
              ) : transactions.length === 0 ? (
                <tr><td colSpan="6" className="py-20 text-center text-on-surface-variant font-bold tracking-widest">NO DATA ARCHIVED</td></tr>
              ) : (
                transactions.map(tx => (
                  <tr key={tx.id} className="group hover:bg-white/5 transition-all">
                    <td className="py-5 px-6">
                      <span className="text-sm font-bold text-on-surface opacity-70 group-hover:opacity-100 transition-opacity">
                        {new Date(tx.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                      </span>
                    </td>
                    <td className="py-5 px-6">
                      <div className="flex flex-col">
                        <span className="text-base font-bold text-on-surface">{tx.description}</span>
                        {tx.merchantName && <span className="text-[10px] uppercase font-bold text-on-surface-variant opacity-60 tracking-wider">@{tx.merchantName}</span>}
                      </div>
                    </td>
                    <td className="py-5 px-6">
                      <span className="px-3 py-1 bg-surface-highest text-primary rounded-full text-[10px] font-black uppercase tracking-wider border border-white/10">
                        {tx.category}
                      </span>
                    </td>
                    <td className="py-5 px-6">
                      <span className="text-xs font-bold text-on-surface-variant opacity-80">
                        {tx.firstName} {tx.lastName}
                      </span>
                    </td>
                    <td className={`py-5 px-6 text-base font-black text-right ${tx.type === 'EXPENSE' ? 'text-danger' : 'text-success'}`}>
                      {tx.type === 'EXPENSE' ? '▼' : '▲'} ₹{(Math.abs(tx.amount)).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </td>
                    <td className="py-5 px-6 text-right">
                      <div className="flex justify-end gap-3 opacity-0 group-hover:opacity-100 transition-all transform translate-x-2 group-hover:translate-x-0">
                        <button
                          className="p-2 bg-surface-highest text-on-surface-variant hover:text-primary hover:bg-surface-bright rounded-lg border border-white/5 transition-all"
                          onClick={() => { setEditingTransaction(tx); setIsModalOpen(true); }}
                        >
                          <Edit2 size={16} />
                        </button>
                        <button
                          className="p-2 bg-surface-highest text-on-surface-variant hover:text-danger hover:bg-surface-bright rounded-lg border border-white/5 transition-all"
                          onClick={() => setDeletingId(tx.id)}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Section */}
        {!loading && total > filters.limit && (
          <div className="flex justify-between items-center p-6 bg-white/2 border-t border-white/5">
            <span className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant">
              Exhibiting {(filters.page - 1) * filters.limit + 1} - {Math.min(filters.page * filters.limit, total)} <span className="mx-2 opacity-30">|</span> Total {total}
            </span>
            <div className="flex gap-3">
              <button
                className={`p-2 bg-surface-highest rounded-lg border border-white/5 transition-all ${filters.page === 1 ? 'opacity-20 cursor-not-allowed' : 'hover:bg-surface-bright text-primary'}`}
                disabled={filters.page === 1}
                onClick={() => setFilters(prev => ({ ...prev, page: prev.page - 1 }))}
              >
                <ChevronLeft size={18} />
              </button>
              <button
                className={`p-2 bg-surface-highest rounded-lg border border-white/5 transition-all ${filters.page * filters.limit >= total ? 'opacity-20 cursor-not-allowed' : 'hover:bg-surface-bright text-primary'}`}
                disabled={filters.page * filters.limit >= total}
                onClick={() => setFilters(prev => ({ ...prev, page: prev.page + 1 }))}
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
        )}
      </Card>

      <TransactionModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={handleSave}
        initialData={editingTransaction}
        activeCategories={activeCategories}
      />

      <ImportModal
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        onImport={handleImport}
      />

      <ConfirmDialog
        isOpen={!!deletingId}
        onClose={() => setDeletingId(null)}
        onConfirm={handleDelete}
        message="Are you sure you want to permanently erase this ledger entry? This action is irreversible."
      />
    </div>
  );
};

const TransactionModal = ({ isOpen, onClose, onSave, initialData, activeCategories = [] }) => {
  const [formData, setFormData] = useState({
    amount: '',
    type: 'EXPENSE',
    category: activeCategories[0] || 'MISCELLANEOUS',
    description: '',
    date: new Date().toISOString().split('T')[0],
    merchantName: ''
  });

  useEffect(() => {
    if (initialData) {
      setFormData({
        amount: Math.abs(initialData.amount),
        type: initialData.type,
        category: initialData.category,
        description: initialData.description || '',
        date: initialData.date.split('T')[0],
        merchantName: initialData.merchantName || ''
      });
    } else if (isOpen) {
      setFormData({
        amount: '',
        type: 'EXPENSE',
        category: activeCategories[0] || 'MISCELLANEOUS',
        description: '',
        date: new Date().toISOString().split('T')[0],
        merchantName: ''
      });
    }
  }, [initialData, isOpen, activeCategories]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.amount || !formData.description) return;
    onSave({
      ...formData,
      amount: parseFloat(formData.amount)
    });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={initialData ? 'Refine Entry' : 'New Entry'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Discard</Button>
          <Button onClick={handleSubmit}>Commit Entry</Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-6">
        <div className="flex gap-4 p-1.5 bg-surface-highest/50 rounded-xl border border-white/5">
          <button
            type="button"
            className={`flex-1 py-2 text-xs font-black uppercase tracking-widest rounded-lg transition-all ${formData.type === 'EXPENSE' ? 'bg-danger text-bg shadow-lg shadow-danger/20' : 'text-on-surface-variant hover:text-on-surface'}`}
            onClick={() => setFormData(prev => ({ ...prev, type: 'EXPENSE' }))}
          >
            Outflow
          </button>
          <button
            type="button"
            className={`flex-1 py-2 text-xs font-black uppercase tracking-widest rounded-lg transition-all ${formData.type === 'INCOME' ? 'bg-success text-bg shadow-lg shadow-success/20' : 'text-on-surface-variant hover:text-on-surface'}`}
            onClick={() => setFormData(prev => ({ ...prev, type: 'INCOME' }))}
          >
            Inflow
          </button>
        </div>

        <div className="grid grid-cols-2 gap-6">
          <Input
            label="Magnitude"
            type="number"
            step="0.01"
            placeholder="0.00"
            required
            value={formData.amount}
            onChange={e => setFormData(prev => ({ ...prev, amount: e.target.value }))}
          />
          <div className="flex flex-col gap-2">
            <label className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant">Classification</label>
            <select
              className="input"
              value={formData.category}
              onChange={e => setFormData(prev => ({ ...prev, category: e.target.value }))}
            >
              {activeCategories.map(cat => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
              {!activeCategories.includes('MISCELLANEOUS') && <option value="MISCELLANEOUS">Miscellaneous</option>}
            </select>
          </div>
        </div>

        <Input
          label="Execution Date"
          type="date"
          required
          value={formData.date}
          onChange={e => setFormData(prev => ({ ...prev, date: e.target.value }))}
        />
        <Input
          label="Description"
          placeholder="Narrative of the movement"
          required
          value={formData.description}
          onChange={e => setFormData(prev => ({ ...prev, description: e.target.value }))}
        />
        <Input
          label="Entity / Merchant"
          placeholder="Destination or Source"
          value={formData.merchantName}
          onChange={e => setFormData(prev => ({ ...prev, merchantName: e.target.value }))}
        />
      </form>
    </Modal>
  );
};

const ImportModal = ({ isOpen, onClose, onImport }) => {
  const [file, setFile] = useState(null);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Import Transactions"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button disabled={!file} onClick={() => onImport(file)}>Import</Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <p className="text-sm text-gray-600">
          Upload a CSV file with your transactions. The file should have columns for:
          date, amount, type, category, and description.
        </p>
        <div className="p-8 border-2 border-dashed border-gray-200 rounded-lg text-center">
          <input
            type="file"
            accept=".csv"
            className="hidden"
            id="csv-upload"
            onChange={e => setFile(e.target.files[0])}
          />
          <label htmlFor="csv-upload" className="cursor-pointer flex flex-col items-center">
            <Download size={32} className="text-gray-400 mb-2" />
            <span className="text-sm font-medium">{file ? file.name : 'Click to select CSV file'}</span>
          </label>
        </div>
      </div>
    </Modal>
  );
};

export default Transactions;

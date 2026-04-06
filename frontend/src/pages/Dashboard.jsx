import React, { useState, useEffect } from 'react';
import {
  ArrowUpRight,
  ArrowDownRight,
  Wallet,
  TrendingUp,
  TrendingDown,
  AlertCircle,
  Bell
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line
} from 'recharts';
import api from '../services/api';
import Card from '../components/common/Card';
import ProgressBar from '../components/common/ProgressBar';
import PageHeader from '../components/layout/PageHeader';
import { useAuth } from '../context/AuthContext';

const Dashboard = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState({
    overview: null,
    categories: [],
    trends: [],
    budgets: [],
    transactions: [],
    alerts: []
  });

  const COLORS = ['#adc7ff', '#4edea3', '#ffb2b7', '#4a8eff', '#31394d', '#c1c6d7'];

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        const period = new Date().toISOString().slice(0, 7);

        const [
          overviewRes,
          categoriesRes,
          trendsRes,
          budgetsRes,
          transactionsRes,
          alertsRes
        ] = await Promise.all([
          api.get(`/dashboard/overview?period=${period}`),
          api.get(`/dashboard/categories?period=${period}`),
          api.get('/dashboard/trends?months=6'),
          api.get('/budgets'),
          api.get('/transactions?limit=5'),
          api.get('/alerts?status=UNREAD&limit=3')
        ]);

        const trendsData = trendsRes.data.months.map((m, i) => ({
          month: m,
          income: trendsRes.data.income[i],
          expenses: trendsRes.data.expenses[i]
        }));

        setData({
          overview: overviewRes.data.summary,
          categories: categoriesRes.data,
          trends: trendsData,
          budgets: budgetsRes.data.filter(b => b.isActive),
          transactions: transactionsRes.data.data,
          alerts: alertsRes.data.data
        });
      } catch (err) {
        console.error('Error fetching dashboard data:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, []);

  if (loading) {
    return <div className="p-12 text-center animate-pulse text-on-surface-variant font-bold uppercase tracking-widest">Initializing Vault...</div>;
  }

  const { overview, categories, trends, budgets, transactions, alerts } = data;

  return (
    <div className="flex flex-col gap-8">
      <PageHeader 
        title={`Hello, ${user?.firstName}`} 
        subtitle="Celestial Archive status: Optimized"
      />

      {/* Hero Display & Summary Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-8 items-stretch">
        <div className="xl:col-span-2">
          <Card className="h-full relative overflow-hidden group border-primary/10 bg-gradient-to-br from-primary/5 to-transparent">
            {/* Background Decorative Element */}
            <div className="absolute -right-20 -top-20 w-80 h-80 bg-primary/10 rounded-full blur-[100px] group-hover:bg-primary/20 transition-all duration-700" />
            
            <div className="relative z-10 flex flex-col justify-between h-full py-4">
              <div>
                <span className="text-sm font-black uppercase tracking-[0.3em] text-primary">Total Liquidity</span>
                <h2 className="text-7xl font-black mt-4 leading-none tracking-tighter text-shadow-glow">
                  ₹{((overview?.totalIncome || 0) - (overview?.totalExpenses || 0)).toLocaleString()}
                </h2>
              </div>
              
              <div className="flex flex-wrap gap-x-12 gap-y-6 mt-16 pb-2 border-t border-white/5 pt-8">
                <div>
                  <span className="text-xs font-black uppercase tracking-widest text-on-surface-variant opacity-60 block">Month Flow</span>
                  <div className="flex items-center gap-2 mt-2 text-success">
                    <ArrowUpRight size={20} />
                    <span className="font-extrabold text-2xl tracking-tight">+₹{(overview?.totalIncome || 0).toLocaleString()}</span>
                  </div>
                </div>
                <div>
                  <span className="text-xs font-black uppercase tracking-widest text-on-surface-variant opacity-60 block">Month Leak</span>
                  <div className="flex items-center gap-2 mt-2 text-danger">
                    <ArrowDownRight size={20} />
                    <span className="font-extrabold text-2xl tracking-tight">-₹{(overview?.totalExpenses || 0).toLocaleString()}</span>
                  </div>
                </div>
              </div>
            </div>
          </Card>
        </div>

        <div className="flex flex-col gap-8 justify-between">
          <SummaryCard 
            title="Active Budgets" 
            value={budgets?.filter(b => b.isActive).length || 0}
            subtitle={`${categories?.length || 0} Categories Tracked`}
            icon={TrendingUp}
            color="blue"
          />
          <SummaryCard 
            title="Pending Alerts" 
            value={alerts?.filter(a => !a.isRead).length || 0}
            subtitle="System Notifications"
            icon={Bell}
            color="yellow"
          />
        </div>
      </div>

      {/* Main Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <Card title="Flow Velocity" subtitle="Income vs Expenses Trends">
          <div style={{ width: '100%', height: 320 }}>
            <ResponsiveContainer>
              <BarChart data={trends} margin={{ top: 20, right: 30, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="0" vertical={false} stroke="rgba(255,255,255,0.05)" />
                <XAxis
                  dataKey="month"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: 'var(--on-surface-variant)', fontSize: 12, fontWeight: 600 }}
                  dy={10}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: 'var(--on-surface-variant)', fontSize: 12, fontWeight: 600 }}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(255,255,255,0.03)' }}
                  contentStyle={{
                    backgroundColor: 'var(--surface-bright)',
                    border: '1px solid var(--outline-variant)',
                    borderRadius: '12px',
                    boxShadow: 'var(--shadow-ambient)'
                  }}
                />
                <Bar dataKey="income" fill="var(--success)" radius={[6, 6, 0, 0]} barSize={24} />
                <Bar dataKey="expenses" fill="var(--danger)" radius={[6, 6, 0, 0]} barSize={24} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title="Tonal Distribution" subtitle="Allocation by Category">
          <div style={{ width: '100%', height: 320 }} className="flex flex-col sm:flex-row items-center">
            <ResponsiveContainer width="100%" height={240}>
              <PieChart>
                <Pie
                  data={categories}
                  innerRadius={70}
                  outerRadius={95}
                  paddingAngle={8}
                  dataKey="amount"
                  nameKey="category"
                  stroke="none"
                >
                  {categories.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--surface-bright)',
                    border: 'none',
                    borderRadius: '12px',
                    color: 'var(--on-surface)'
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="flex flex-col justify-center gap-3 w-full sm:w-64 pl-0 sm:pl-8">
              {categories.slice(0, 5).map((cat, i) => (
                <div key={cat.category} className="flex items-center gap-3">
                  <div className="w-2 h-2 rounded-full ring-4 ring-white/5" style={{ background: COLORS[i % COLORS.length] }} />
                  <div className="flex flex-col">
                    <span className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant">{cat.category}</span>
                    <span className="text-sm font-bold">₹{(cat.amount || 0).toLocaleString()}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Card>
      </div>

      {/* Final Row: Recent & Progress */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <Card title="Vault Log" subtitle="Recent Ledger Entries">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="text-on-surface-variant text-[10px] uppercase font-black tracking-widest">
                  <th className="pb-5 px-2">Description</th>
                  <th className="pb-5 px-2">Status</th>
                  <th className="pb-5 px-2 text-right">Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {transactions.map(tx => (
                  <tr key={tx.id} className="group hover:bg-white/5 transition-colors">
                    <td className="py-4 px-2">
                      <div className="flex flex-col">
                        <span className="text-sm font-bold text-on-surface line-clamp-1">{tx.description}</span>
                        <span className="text-xs text-on-surface-variant">{new Date(tx.date).toLocaleDateString()}</span>
                      </div>
                    </td>
                    <td className="py-4 px-2">
                      <span className="px-2 py-0.5 bg-surface-highest text-on-surface-variant rounded text-[10px] font-black uppercase tracking-tighter border border-white/5">
                        {tx.category}
                      </span>
                    </td>
                    <td className={`py-4 px-2 text-sm font-black text-right ${tx.type === 'EXPENSE' ? 'text-danger' : 'text-success'}`}>
                      {tx.type === 'EXPENSE' ? '▼' : '▲'} ₹{(Math.abs(tx.amount)).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card title="Target Metrics" subtitle="Active Budget Consumption">
          <div className="flex flex-col gap-8 py-2">
            {budgets.length > 0 ? (
              budgets.slice(0, 4).map(budget => (
                <ProgressBar
                  key={budget.id}
                  label={budget.category}
                  value={budget.currentSpending}
                  max={budget.amountLimit}
                />
              ))
            ) : (
              <div className="flex flex-col items-center justify-center py-12 text-on-surface-variant opacity-40">
                <TrendingUp size={48} />
                <p className="mt-4 font-bold uppercase tracking-widest text-xs">No active targets</p>
              </div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
};

const SummaryCard = ({ title, value, subtitle, icon: Icon, color }) => {
  const colorMap = {
    blue: 'bg-primary/10 text-primary border border-primary/20',
    green: 'bg-success/10 text-success border border-success/20',
    yellow: 'bg-warning/10 text-warning border border-warning/20',
    red: 'bg-danger/10 text-danger border border-danger/20'
  };

  return (
    <Card className="relative overflow-hidden group hover:scale-[1.02] transition-all duration-300 border-white/5 bg-white/[0.02]">
      <div className="flex items-center gap-6 p-2">
        <div className={`p-5 rounded-2xl ${colorMap[color]} shadow-lg group-hover:shadow-current/20 transition-all`}>
          <Icon size={28} />
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant opacity-70 block">{title}</span>
          <h3 className="text-3xl font-black text-on-surface tracking-tighter">{value}</h3>
          <span className="text-[11px] font-bold text-on-surface-variant opacity-50">{subtitle}</span>
        </div>
      </div>
    </Card>
  );
};

export default Dashboard;

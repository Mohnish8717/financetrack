import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Wallet,
  TrendingUp,
  Bell,
  Users,
  Settings,
  LogOut,
  X
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const Sidebar = ({ isOpen, onClose }) => {
  const { logout, user } = useAuth();

  const navItems = [
    { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
    { name: 'Transactions', path: '/transactions', icon: Wallet },
    { name: 'Budgets', path: '/budgets', icon: TrendingUp },
    { name: 'Alerts', path: '/alerts', icon: Bell },
  ];

  // RBAC: Show Family for all members; Shared Expenses only for those with a family
  if (user?.familyId || user?.role === 'OWNER') {
    navItems.push({ name: 'Family', path: '/family', icon: Users });
  }

  if (user?.familyId) {
    navItems.push({ name: 'Shared Expenses', path: '/shared', icon: Users });
  }

  const bottomItems = [
    { name: 'Settings', path: '/settings', icon: Settings },
  ];

  const navLinkClass = ({ isActive }) =>
    `flex items-center gap-3 px-[14px] py-[12px] rounded-[10px] font-semibold text-sm transition-all duration-200 w-full text-left cursor-pointer border-none bg-transparent ${
      isActive 
        ? 'bg-primary/10 text-primary' 
        : 'text-on-surface-variant hover:bg-white/5 hover:text-on-surface hover:translate-x-[4px]'
    }`;

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-[#060e20]/60 backdrop-blur-sm z-40 md:hidden"
          onClick={onClose}
        />
      )}

      <aside className={`fixed top-0 left-0 bottom-0 w-[260px] bg-[#131b2e]/80 backdrop-blur-[20px] border-r border-[var(--outline-variant)] flex flex-col z-50 transition-transform duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] ${isOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}`}>
        <div className="h-[80px] flex items-center justify-between px-lg">
          <div className="text-[22px] font-extrabold tracking-tight bg-gradient-to-br from-primary to-primary-container text-transparent bg-clip-text">Celestial</div>
          <button className="md:hidden bg-transparent border-none text-on-surface-variant" onClick={onClose}>
            <X size={24} />
          </button>
        </div>

        <nav className="flex-1 flex flex-col py-md">
          <div className="flex flex-col gap-2 px-md">
            {navItems.map((item) => (
              <NavLink
                key={item.name}
                to={item.path}
                className={navLinkClass}
                onClick={() => window.innerWidth < 768 && onClose()}
              >
                <item.icon size={20} />
                <span>{item.name}</span>
              </NavLink>
            ))}
          </div>

          <div className="flex flex-col gap-2 px-md mt-auto pt-md border-t border-[var(--outline-variant)]">
            {bottomItems.map((item) => (
              <NavLink
                key={item.name}
                to={item.path}
                className={navLinkClass}
                onClick={() => window.innerWidth < 768 && onClose()}
              >
                <item.icon size={20} />
                <span>{item.name}</span>
              </NavLink>
            ))}

            <button className="flex items-center gap-3 px-[14px] py-[12px] rounded-[10px] text-on-surface-variant font-semibold text-sm transition-all duration-200 border-none bg-transparent w-full text-left cursor-pointer hover:bg-white/5 hover:text-danger hover:translate-x-[4px]" onClick={logout}>
              <LogOut size={20} />
              <span>Logout</span>
            </button>
          </div>
        </nav>
      </aside>
    </>
  );
};

export default Sidebar;

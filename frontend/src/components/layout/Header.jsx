import React from 'react';
import { Menu, User, Bell } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const Header = ({ onMenuClick }) => {
  const { user } = useAuth();

  return (
    <header className="h-[80px] bg-[#0b1326]/80 md:bg-transparent px-lg md:px-xl flex items-center justify-between sticky top-0 z-30 backdrop-blur-md animate-fade-in">
      <button className="md:hidden bg-surface-low border border-[var(--outline-variant)] text-on-surface p-2 rounded-lg" onClick={onMenuClick}>
        <Menu size={24} />
      </button>

      <div className="flex-1"></div>

      <div className="flex items-center gap-[24px]">
        <button className="relative bg-surface-low border border-[var(--outline-variant)] text-on-surface-variant flex items-center justify-center p-[10px] rounded-xl transition-all duration-200 hover:bg-surface-high hover:text-primary hover:-translate-y-[1px]">
          <Bell size={20} />
          <span className="absolute -top-[2px] -right-[2px] w-[8px] h-[8px] bg-primary rounded-full shadow-[0_0_10px_var(--primary)]" />
        </button>

        <div className="flex items-center gap-4 pl-xl">
          <div className="hidden md:flex flex-col items-end">
            <span className="text-[15px] font-bold text-on-surface tracking-tight">{user?.firstName} {user?.lastName}</span>
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-primary opacity-80">{user?.role}</span>
          </div>
          <div className="w-[42px] h-[42px] bg-gradient-to-br from-surface-high to-surface-highest border border-[var(--outline-variant)] rounded-xl flex items-center justify-center text-primary transition-all duration-200 hover:border-primary hover:scale-105">
            <User size={22} />
          </div>
        </div>
      </div>
    </header>
  );
};

export default Header;

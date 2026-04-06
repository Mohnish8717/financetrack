import React, { createContext, useContext, useState, useCallback } from 'react';
import { CheckCircle, AlertCircle, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);

  const showToast = useCallback((message, type = 'success', duration = 3000) => {
    const id = Math.random().toString(36).substr(2, 9);
    setToasts((prev) => [...prev, { id, message, type }]);

    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, duration);
  }, []);

  const removeToast = (id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const icons = {
    success: <CheckCircle size={20} className="text-success" />,
    error: <AlertCircle size={20} className="text-danger" />,
    info: <Info size={20} className="text-primary" />,
    warning: <AlertCircle size={20} className="text-warning" />,
  };

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div className="fixed bottom-6 right-6 flex flex-col gap-3 z-[200]">
        {toasts.map((toast) => {
          const typeColors = {
            success: 'border-l-success',
            error: 'border-l-danger',
            warning: 'border-l-warning',
            info: 'border-l-primary',
          }[toast.type] || 'border-l-primary';

          return (
            <div key={toast.id} className={`flex items-center gap-3 py-3 px-4 bg-surface-high border-y border-r border-l-4 border-y-[var(--outline-variant)] border-r-[var(--outline-variant)] rounded-xl shadow-[0_20px_40px_rgba(6,14,32,0.4)] min-w-[300px] max-w-[450px] animate-[toast-slide-in_0.3s_cubic-bezier(0.68,-0.55,0.265,1.55)] ${typeColors}`}>
              <div className="flex-shrink-0">
                {icons[toast.type]}
              </div>
              <div className="flex-1 text-sm font-medium text-on-surface">
                {toast.message}
              </div>
              <button 
                className="bg-transparent border-none text-on-surface-variant cursor-pointer hover:text-on-surface transition-colors" 
                onClick={() => removeToast(toast.id)}
              >
                <X size={16} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
};

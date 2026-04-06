import React, { useEffect } from 'react';
import { X } from 'lucide-react';

const Modal = ({ 
  isOpen, 
  onClose, 
  title, 
  children, 
  footer,
  size = 'md'
}) => {
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const sizeClasses = {
    sm: 'w-full md:w-[440px]',
    md: 'w-full md:w-[640px]',
    lg: 'w-full md:w-[840px]',
  }[size] || 'w-full md:w-[640px]';

  return (
    <div className="fixed inset-0 bg-[#060e20]/70 backdrop-blur-[10px] flex items-center justify-center z-[100] p-0 md:p-md animate-[modal-overlay-fade_0.3s_ease]" onClick={onClose}>
      <div 
        className={`bg-gradient-to-br from-surface-high to-surface-low border border-[var(--outline-variant)] rounded-none md:rounded-[20px] flex flex-col max-h-[100vh] md:max-h-[90vh] shadow-[0_20px_40px_rgba(6,14,32,0.4),0_0_20px_rgba(0,0,0,0.4)] animate-[modal-fade-in_0.4s_cubic-bezier(0.16,1,0.3,1)] ${sizeClasses}`} 
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-xl flex items-center justify-between">
          <h3 className="text-[24px] font-extrabold tracking-tight">{title}</h3>
          <button className="bg-surface-highest border border-[var(--outline-variant)] text-on-surface-variant cursor-pointer p-2 rounded-[10px] transition-all duration-200 flex items-center justify-center hover:bg-surface-bright hover:text-on-surface hover:rotate-90" onClick={onClose}>
            <X size={20} />
          </button>
        </div>
        
        <div className="px-xl pb-xl overflow-y-auto">
          {children}
        </div>
        
        {footer && (
          <div className="p-xl bg-black/10 flex justify-end gap-md md:rounded-b-[20px]">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

export default Modal;

import React from 'react';

const Card = ({ children, title, subtitle, footer, className = '', onClick }) => {
  return (
    <div 
      className={`glass-card p-6 ${className} ${onClick ? 'cursor-pointer hover:bg-white/5 transition-all' : ''}`}
      onClick={onClick}
    >
      {(title || subtitle) && (
        <div className="mb-6">
          {title && <h3 className="text-xl font-bold leading-tight">{title}</h3>}
          {subtitle && <p className="text-on-surface-variant text-sm mt-1">{subtitle}</p>}
        </div>
      )}
      <div className="card-body">
        {children}
      </div>
      {footer && (
        <div className="mt-8 pt-6 border-t border-white/5">
          {footer}
        </div>
      )}
    </div>
  );
};

export default Card;

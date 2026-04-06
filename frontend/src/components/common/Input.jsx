import React from 'react';

const Input = ({ 
  label, 
  error, 
  type = 'text', 
  className = '', 
  id,
  ...props 
}) => {
  const inputId = id || `input-${Math.random().toString(36).substr(2, 9)}`;
  
  return (
    <div className={`input-group flex flex-col gap-2 ${className}`}>
      {label && (
        <label htmlFor={inputId} className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
          {label}
        </label>
      )}
      <input
        id={inputId}
        type={type}
        className={`input ${error ? 'border-danger/50' : ''}`}
        {...props}
      />
      {error && (
        <span className="text-xs text-danger mt-1 font-medium">{error}</span>
      )}
    </div>
  );
};

export default Input;

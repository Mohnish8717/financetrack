import React from 'react';

const ProgressBar = ({ 
  value, 
  max = 100, 
  label, 
  showPercentage = true,
  className = ''
}) => {
  const percentage = Math.min(Math.round((value / max) * 100), 100);
  
  let colorClass = 'bg-success';
  if (percentage >= 100) colorClass = 'bg-danger shadow-[0_0_15px_rgba(255,178,183,0.3)]';
  else if (percentage >= 80) colorClass = 'bg-warning shadow-[0_0_15px_rgba(245,158,11,0.3)]';
  else colorClass = 'btn-primary';

  return (
    <div className={`progress-container ${className}`}>
      <div className="flex justify-between items-baseline mb-2">
        {label && <span className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">{label}</span>}
        {showPercentage && <span className="text-sm font-bold text-on-surface">{percentage}%</span>}
      </div>
      <div className="progress-track bg-surface-highest/50 rounded-full h-3 overflow-hidden border border-white/5">
        <div 
          className={`progress-fill ${colorClass} h-full transition-all duration-700 ease-out flex items-center justify-end pr-1`}
          style={{ width: `${percentage}%` }}
        >
          <div className="w-1 h-1 bg-white/40 rounded-full blur-[1px]" />
        </div>
      </div>
    </div>
  );
};

export default ProgressBar;

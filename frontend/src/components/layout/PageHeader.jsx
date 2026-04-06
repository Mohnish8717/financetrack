import React from 'react';

const PageHeader = ({ title, subtitle, actions, className = "" }) => {
  return (
    <div className={`mb-xl animate-fade-in ${className}`}>
      <div className="flex flex-col justify-between items-start gap-md sm:flex-row sm:items-end">
        <div>
          <h1 className="text-4xl sm:text-[42px] font-black tracking-tighter text-on-surface leading-none text-shadow-glow">
            {title}
          </h1>
          {subtitle && (
            <p className="text-on-surface-variant text-[15px] font-medium mt-xs opacity-80">
              {subtitle}
            </p>
          )}
        </div>
        {actions && (
          <div className="flex gap-md items-center w-full sm:w-auto max-sm:[&>*]:flex-1">
            {actions}
          </div>
        )}
      </div>
    </div>
  );
};

export default PageHeader;

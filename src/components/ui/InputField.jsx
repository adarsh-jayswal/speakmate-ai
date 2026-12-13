import React from 'react';

export default function InputField({
  id,
  label,
  icon,
  error,
  rightAction,
  className = '',
  ...props
}) {
  return (
    <div>
      {label && (
        <label
          htmlFor={id}
          className="block text-label-lg font-label text-light-on-surface mb-1 sm:mb-1.5"
        >
          {label}
        </label>
      )}
      <div className="relative">
        {icon && (
          <span className="material-symbols-outlined text-[18px] sm:text-[20px] text-light-outline absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none">
            {icon}
          </span>
        )}
        <input
          id={id}
          className={`w-full ${icon ? 'pl-10 sm:pl-11' : 'pl-3.5'} ${
            rightAction ? 'pr-11' : 'pr-3.5'
          } py-2.5 sm:py-3 rounded bg-light-surface-container-low border ${
            error ? 'border-light-error' : 'border-light-outline-variant'
          } text-body-md sm:text-body-lg text-light-on-surface placeholder:text-light-outline focus:outline-none focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 transition-all ${className}`}
          {...props}
        />
        {rightAction}
      </div>
      {error && (
        <p className="mt-1.5 text-label-sm font-label text-light-error flex items-center gap-1">
          <span className="material-symbols-outlined text-[15px]">error</span>
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}

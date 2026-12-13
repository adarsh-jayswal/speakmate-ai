import React from 'react';

const BADGE_VARIANTS = {
  primary: 'bg-primary-soft text-light-primary',
  secondary: 'bg-secondary-soft text-light-secondary',
  success: 'bg-success-container text-on-success-container',
  warning: 'bg-accent-warm-container text-on-accent-warm-container',
  error: 'bg-light-error-container text-light-on-error-container',
};

export default function Badge({ variant = 'primary', className = '', children }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-label text-label-sm ${BADGE_VARIANTS[variant] || BADGE_VARIANTS.primary} ${className}`}
    >
      {children}
    </span>
  );
}

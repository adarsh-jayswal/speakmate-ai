import React from 'react';
import { Link } from 'react-router-dom';

const VARIANT_CLASSES = {
  primary:
    'bg-light-primary text-light-on-primary shadow-sm hover:bg-light-primary-container',
  secondary:
    'bg-light-surface-container-low text-light-primary hover:bg-primary-soft',
  outline:
    'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:border-light-primary',
  soft: 'bg-primary-soft text-light-primary hover:bg-light-surface-container-high',
  icon: 'w-9 h-9 rounded-full bg-primary-soft text-light-primary hover:bg-light-surface-container-high p-0',
};

export default function Button({
  variant = 'primary',
  to,
  className = '',
  children,
  ...props
}) {
  const base =
    'inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3 rounded-full font-label text-label-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary';
  const classes = `${variant === 'icon' ? 'inline-flex items-center justify-center transition-colors' : base} ${VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary} ${className}`;

  if (to) {
    return (
      <Link to={to} className={classes} {...props}>
        {children}
      </Link>
    );
  }

  return (
    <button className={classes} {...props}>
      {children}
    </button>
  );
}

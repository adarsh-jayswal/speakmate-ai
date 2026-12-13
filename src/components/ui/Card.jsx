import React from 'react';

export default function Card({
  variant = 'elevated',
  className = '',
  children,
  ...props
}) {
  const variantStyles = {
    elevated:
      'bg-light-surface-container-lowest rounded-xl p-gutter-lg border border-light-outline-variant/50 shadow-sm',
    action:
      'bg-light-surface-container-lowest rounded-xl p-gutter-lg border border-light-outline-variant/50 shadow-sm flex flex-col justify-between gap-gutter-lg',
    interactive:
      'bg-light-surface-container-lowest rounded-xl p-gutter-lg border border-light-outline-variant/50 shadow-sm hover:border-light-primary transition-colors',
  };

  return (
    <div
      className={`${variantStyles[variant] || variantStyles.elevated} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

import React from 'react';

const COLOR_MAP = {
  primary: 'bg-light-primary',
  secondary: 'bg-light-secondary',
  success: 'bg-success',
  'accent-warm': 'bg-accent-warm',
};

export default function ProgressBar({
  value = 0,
  max = 100,
  color = 'primary',
  heightClass = 'h-2',
  className = '',
}) {
  const pct = Math.min(100, Math.max(0, Math.round((value / max) * 100)));
  return (
    <div
      className={`w-full ${heightClass} rounded-full bg-light-surface-container-high overflow-hidden ${className}`}
    >
      <div
        className={`h-full rounded-full transition-all duration-300 ${COLOR_MAP[color] || COLOR_MAP.primary}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

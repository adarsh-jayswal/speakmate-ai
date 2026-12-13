import React from 'react';

export default function AITeacherResponseCard({
  badge = 'SpeakMate AI Teacher',
  title,
  explanation,
  meaningLabel,
  examples = [],
  practicePrompt,
  children,
}) {
  return (
    <div className="rounded-xl bg-secondary-soft border border-light-secondary/20 p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-sm">
      {badge && (
        <span className="font-label text-label-sm text-light-secondary">{badge}</span>
      )}
      {title && (
        <h3 className="font-title text-title-md text-light-on-surface">{title}</h3>
      )}
      {explanation && (
        <p className="font-body text-body-md text-light-on-surface">{explanation}</p>
      )}
      {meaningLabel && (
        <div className="p-gutter-sm rounded-md bg-light-surface-container-lowest border border-light-outline-variant/40">
          <p className="font-body text-body-md text-light-on-surface">{meaningLabel}</p>
        </div>
      )}
      {examples.length > 0 && (
        <ul className="flex flex-col gap-1 pl-4 list-disc font-body text-body-md text-light-on-surface">
          {examples.map((ex, i) => (
            <li key={i}>{ex}</li>
          ))}
        </ul>
      )}
      {practicePrompt && (
        <p className="font-label text-label-sm text-light-primary">{practicePrompt}</p>
      )}
      {children}
    </div>
  );
}

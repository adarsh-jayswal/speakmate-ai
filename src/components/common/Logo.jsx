import React from 'react';
import { Link } from 'react-router-dom';

export default function Logo({ to = '/', size = 'md', asSpan = false }) {
  const boxSize = size === 'sm' ? 'w-8 h-8 sm:w-9 sm:h-9' : 'w-9 h-9';
  const iconSize = size === 'sm' ? 'text-[18px] sm:text-[20px]' : 'text-[20px]';
  const textSize = size === 'sm' ? 'text-title-md sm:text-title-lg' : 'text-title-lg';

  const content = (
    <>
      <span
        className={`inline-flex items-center justify-center ${boxSize} rounded-md bg-light-primary text-light-on-primary shadow-sm`}
      >
        <span
          className={`material-symbols-outlined ${iconSize} icon-filled`}
          aria-hidden="true"
        >
          record_voice_over
        </span>
      </span>
      <span
        className={`font-headline font-bold ${textSize} text-light-on-surface tracking-tight`}
      >
        SpeakMate AI
      </span>
    </>
  );

  if (asSpan || !to) {
    return <div className="flex items-center gap-gutter-sm">{content}</div>;
  }

  return (
    <Link
      to={to}
      className="flex items-center gap-gutter-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary rounded-md"
    >
      {content}
    </Link>
  );
}

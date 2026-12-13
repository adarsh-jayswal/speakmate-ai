import React from 'react';
import { ASSETS } from '../../data/assets';

export default function ChatBubble({
  sender = 'ai',
  avatarSrc,
  avatarAlt,
  children,
}) {
  if (sender === 'student') {
    return (
      <div className="flex items-start justify-end gap-gutter-sm">
        <div className="max-w-lg rounded-xl rounded-tr-sm bg-light-primary text-light-on-primary p-gutter-md shadow-sm">
          {children}
        </div>
        <img
          src={avatarSrc || ASSETS.aaravAvatar}
          loading="lazy"
          decoding="async"
          alt={avatarAlt || 'Aarav'}
          className="w-8 h-8 rounded-full object-cover shrink-0 mt-1"
        />
      </div>
    );
  }

  return (
    <div className="flex items-start gap-gutter-sm">
      <img
        src={avatarSrc || ASSETS.aiTeacherAvatar}
        loading="lazy"
        decoding="async"
        alt={avatarAlt || 'AI Teacher'}
        className="w-8 h-8 rounded-full object-cover shrink-0 mt-1"
      />
      <div className="max-w-xl rounded-xl rounded-tl-sm bg-secondary-soft border border-light-secondary/20 p-gutter-md flex flex-col gap-gutter-sm">
        {children}
      </div>
    </div>
  );
}

import React from 'react';
import { Link } from 'react-router-dom';
import Logo from '../components/common/Logo';

export default function AuthLayout({
  children,
  headerRight,
  showBackToLogin = false,
  badgeText = 'Hindi • English • Hinglish',
  cardMaxWidth = 'sm:max-w-[460px]',
  cardExtraClass = '',
}) {
  return (
    <div className="bg-light-surface text-light-on-surface antialiased min-h-screen flex flex-col justify-between selection:bg-light-primary selection:text-light-on-primary">
      {/* Minimal Responsive Header */}
      <header className="w-full py-gutter-md px-gutter-md sm:px-page-margin">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <Logo to="/" size="sm" />
          {headerRight ? (
            headerRight
          ) : showBackToLogin ? (
            <Link
              to="/login"
              className="inline-flex items-center gap-1 sm:gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-full bg-light-surface-container-low border border-light-outline-variant text-label-sm font-label text-light-on-surface hover:bg-light-surface-container transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
            >
              <span className="material-symbols-outlined text-[14px] sm:text-[15px]">
                arrow_back
              </span>
              <span>Back to Login</span>
            </Link>
          ) : (
            <div className="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1 rounded-full bg-secondary-soft border border-light-secondary/15">
              <span className="material-symbols-outlined text-[14px] sm:text-[15px] text-light-secondary">
                translate
              </span>
              <span className="text-label-sm font-label text-light-secondary">
                {badgeText}
              </span>
            </div>
          )}
        </div>
      </header>

      {/* Centered Auth Card */}
      <main className="flex-1 flex items-center justify-center px-gutter-md sm:px-page-margin py-gutter-sm sm:py-gutter-lg">
        <div
          className={`w-full ${cardMaxWidth} bg-light-surface-container-lowest rounded-xl p-gutter-lg sm:p-gutter-xl border border-light-outline-variant/50 shadow-sm ${cardExtraClass}`}
        >
          {children}
        </div>
      </main>

      {/* Minimal Footer */}
      <footer className="w-full py-gutter-md px-gutter-md sm:px-page-margin text-center">
        <p className="text-label-sm font-label text-light-on-surface-variant">
          SpeakMate AI • From Learning Your First Word to Speaking Confidently.
        </p>
      </footer>
    </div>
  );
}

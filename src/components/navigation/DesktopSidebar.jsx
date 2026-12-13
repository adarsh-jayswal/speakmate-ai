import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { SIDEBAR_NAV_ITEMS } from '../../data/navigation';
import { ASSETS } from '../../data/assets';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useLearning } from '../../context/LearningContext';
import LanguageSwitcher from '../common/LanguageSwitcher';
import Logo from '../common/Logo';

export default function DesktopSidebar({ activeNav = 'dashboard', learnerName = 'Aarav Sharma', learnerCategory = 'College Student', avatarSrc }) {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const { language, flag } = useLanguage();
  const { activeProfile } = useLearning();
  const [loggingOut, setLoggingOut] = useState(false);

  const explanationPref =
    activeProfile?.preferred_explanation_language || 'Both Hindi + English';

  const handleLogout = async () => {
    setLoggingOut(true);
    await logout();
    navigate('/login', { replace: true });
  };
  return (
    <aside className="hidden lg:flex lg:flex-col lg:w-64 shrink-0 min-h-screen bg-light-surface-container-lowest border-r border-light-outline-variant/50 p-gutter-md justify-between">
      <div className="flex flex-col gap-gutter-lg">
        {/* Brand */}
        <div className="px-gutter-sm pt-gutter-xs">
          <Logo to="/dashboard" />
        </div>

        {/* Learner Profile Pill */}
        <Link
          to="/profiles"
          className="flex items-center gap-gutter-sm p-gutter-sm rounded-lg bg-light-surface-container-low border border-light-outline-variant/40 hover:border-light-primary/40 transition-colors"
        >
          <img
            src={avatarSrc || ASSETS.aaravAvatar}
            loading="lazy"
            decoding="async"
            onError={(e) => {
              e.currentTarget.src = ASSETS.aaravAvatar;
            }}
            alt={learnerName}
            className="w-9 h-9 rounded-full object-cover shrink-0"
          />
          <div className="flex flex-col min-w-0">
            <span className="font-label text-label-lg text-light-on-surface truncate">
              {learnerName}
            </span>
            <span className="font-body text-label-sm text-light-on-surface-variant truncate">
              {learnerCategory}
            </span>
          </div>
        </Link>

        {/* Desktop Sidebar Language Switcher */}
        <LanguageSwitcher variant="sidebar" />

        {/* Primary Navigation */}
        <nav className="flex flex-col gap-gutter-xs" aria-label="Main Navigation">
          {SIDEBAR_NAV_ITEMS.map((item) => {
            const isActive = item.key === activeNav;
            const displayLabel = item.key === 'learn' ? `Learn ${language}` : item.label;
            return (
              <Link
                key={item.key}
                to={item.to}
                aria-current={isActive ? 'page' : undefined}
                className={`flex items-center gap-gutter-sm px-3 py-2.5 rounded-md font-label text-label-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary ${
                  isActive
                    ? 'bg-primary-soft text-light-primary'
                    : 'text-light-on-surface-variant hover:bg-light-surface-container'
                }`}
              >
                <span
                  className={`material-symbols-outlined text-[20px] ${isActive ? 'icon-filled' : ''}`}
                  aria-hidden="true"
                >
                  {item.icon}
                </span>
                <span>{displayLabel}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="flex flex-col gap-gutter-sm mt-gutter-lg">
        <div className="p-gutter-sm rounded-lg bg-secondary-soft text-light-on-secondary-container flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-light-secondary">
            {flag} {language} · Explanations
          </span>
          <span className="font-body text-body-md">{explanationPref}</span>
        </div>
        <button
          type="button"
          disabled={loggingOut}
          onClick={handleLogout}
          className="flex items-center gap-gutter-sm px-3 py-2.5 rounded-md font-label text-label-lg text-light-on-surface-variant hover:bg-light-error-container/60 hover:text-light-error disabled:opacity-60 transition-colors"
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            logout
          </span>
          <span>{loggingOut ? 'Signing out...' : 'Logout'}</span>
        </button>
      </div>
    </aside>
  );
}

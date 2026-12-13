import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ASSETS } from '../../data/assets';
import { useAuth } from '../../context/AuthContext';
import LanguageSwitcher from '../common/LanguageSwitcher';
import Logo from '../common/Logo';

export default function MobileTopBar({ learnerName = 'Aarav Sharma', avatarSrc }) {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <header className="lg:hidden sticky top-0 z-30 bg-light-surface-container-lowest border-b border-light-outline-variant/50 px-gutter-md h-16 flex items-center justify-between">
      <Logo to="/dashboard" />
      <div className="flex items-center gap-gutter-xs relative">
        <LanguageSwitcher variant="mobile" />
        <Link to="/profiles" aria-label="Switch learner profile">
          <img
            src={avatarSrc || ASSETS.aaravAvatar}
            loading="lazy"
            decoding="async"
            onError={(e) => {
              e.currentTarget.src = ASSETS.aaravAvatar;
            }}
            alt={learnerName}
            className="w-9 h-9 rounded-full object-cover"
          />
        </Link>
        <button
          type="button"
          disabled={loggingOut}
          onClick={handleLogout}
          aria-label="Logout"
          className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-light-surface-container-low text-light-on-surface-variant hover:bg-light-error-container/60 hover:text-light-error disabled:opacity-60 transition-colors"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            logout
          </span>
        </button>
      </div>
    </header>
  );
}

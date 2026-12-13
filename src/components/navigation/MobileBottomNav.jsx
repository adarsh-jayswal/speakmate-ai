import React from 'react';
import { Link } from 'react-router-dom';
import { MOBILE_BOTTOM_NAV_ITEMS } from '../../data/navigation';

export default function MobileBottomNav({ activeNav = 'dashboard' }) {
  return (
    <nav
      className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-light-surface-container-lowest border-t border-light-outline-variant/60 px-gutter-sm py-2 flex items-center justify-around"
      aria-label="Mobile Navigation"
    >
      {MOBILE_BOTTOM_NAV_ITEMS.map((item) => {
        const isActive = item.key === activeNav;
        return (
          <Link
            key={item.key}
            to={item.to}
            aria-current={isActive ? 'page' : undefined}
            className={`flex flex-col items-center gap-0.5 rounded-md px-2 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary ${
              isActive ? 'text-light-primary' : 'text-light-on-surface-variant'
            }`}
          >
            <span
              className={`material-symbols-outlined text-[22px] ${isActive ? 'icon-filled' : ''}`}
              aria-hidden="true"
            >
              {item.icon}
            </span>
            <span className="font-label text-label-sm">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

import React from 'react';
import DesktopSidebar from '../components/navigation/DesktopSidebar';
import MobileTopBar from '../components/navigation/MobileTopBar';
import MobileBottomNav from '../components/navigation/MobileBottomNav';
import { useLearning } from '../context/LearningContext';

export default function AppShell({
  activeNav = 'dashboard',
  learnerName,
  learnerCategory,
  mainClassName = 'flex-1 p-gutter-md md:p-gutter-xl pb-24 lg:pb-gutter-xl max-w-6xl w-full mx-auto flex flex-col gap-gutter-xl',
  children,
}) {
  const { activeProfile } = useLearning();
  const displayName = learnerName || activeProfile.name;
  const displayCategory = learnerCategory || activeProfile.category;
  const avatarSrc = activeProfile.avatar;

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-light-surface text-light-on-surface font-body antialiased">
      <DesktopSidebar
        activeNav={activeNav}
        learnerName={displayName}
        learnerCategory={displayCategory}
        avatarSrc={avatarSrc}
      />
      <MobileTopBar learnerName={displayName} avatarSrc={avatarSrc} />
      <main className={mainClassName}>{children}</main>
      <MobileBottomNav activeNav={activeNav} />
    </div>
  );
}

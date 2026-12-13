import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AppShell from '../../layouts/AppShell';
import { useAuth } from '../../context/AuthContext';
import { useLearning } from '../../context/LearningContext';
import { exportAccountData } from '../../services/authService';

export default function MultipleLearnerProfilesPage() {
  const navigate = useNavigate();
  const { deleteUserAccount } = useAuth();
  const {
    profiles,
    profilesLoading,
    profilesError,
    activeProfile,
    activeProfileId,
    switchActiveProfile,
    updateLearnerProfile,
    deleteLearnerProfile,
  } = useLearning();
  const [controlsExpanded, setControlsExpanded] = useState(false);
  const [savingKidSafeId, setSavingKidSafeId] = useState(null);
  const [exportingData, setExportingData] = useState(false);
  const [privacyFeedback, setPrivacyFeedback] = useState('');
  const [showDeleteAccount, setShowDeleteAccount] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [switchingId, setSwitchingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [actionError, setActionError] = useState('');

  const handleToggleKidSafe = async (profile) => {
    setActionError('');
    setPrivacyFeedback('');
    setSavingKidSafeId(profile.id);
    try {
      const nextVal = !profile.kid_safe_mode;
      await updateLearnerProfile(profile.id, { kid_safe_mode: nextVal });
      setPrivacyFeedback(
        `Kid-Safe filter ${nextVal ? 'enabled' : 'set to standard'} for ${profile.name}.`
      );
    } catch (err) {
      setActionError(err.message || 'Unable to update Kid-Safe setting.');
    } finally {
      setSavingKidSafeId(null);
    }
  };

  const handleExportData = async () => {
    setActionError('');
    setPrivacyFeedback('');
    setExportingData(true);
    try {
      const data = await exportAccountData();
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'speakmate-account-export.json';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      setPrivacyFeedback('Account & learner progress exported as JSON.');
    } catch (err) {
      setActionError(err.message || 'Failed to export account data.');
    } finally {
      setExportingData(false);
    }
  };

  const handleDeleteAccount = async (e) => {
    e.preventDefault();
    if (!deletePassword) {
      setActionError('Please enter your password to confirm account deletion.');
      return;
    }
    setActionError('');
    setDeletingAccount(true);
    try {
      await deleteUserAccount(deletePassword);
      navigate('/', { replace: true });
    } catch (err) {
      setActionError(err.message || 'Unable to delete account. Verify your password.');
    } finally {
      setDeletingAccount(false);
    }
  };

  const handleSwitchProfile = async (profileId) => {
    setActionError('');
    setSwitchingId(profileId);
    try {
      await switchActiveProfile(profileId);
    } catch (err) {
      setActionError(err.message || 'Unable to switch learner profile.');
    } finally {
      setSwitchingId(null);
    }
  };

  const handleDeleteProfile = async (profileId) => {
    setActionError('');
    setDeletingId(profileId);
    try {
      await deleteLearnerProfile(profileId);
      setConfirmDeleteId(null);
    } catch (err) {
      setActionError(err.message || 'Unable to delete learner profile.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <AppShell activeNav="profile">
      <section className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface text-balance">
            Who&apos;s Learning Today?
          </h1>
          <p className="font-body text-body-lg text-light-on-surface-variant text-pretty">
            Create separate learning profiles for everyone in your family.
          </p>
        </div>

        <Link
          to="/onboarding"
          className="inline-flex items-center justify-center gap-gutter-xs px-gutter-lg py-3 rounded-full bg-light-primary text-light-on-primary shadow-sm hover:bg-light-primary-container font-label text-label-lg self-start"
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            person_add
          </span>
          <span>Add New Learner</span>
        </Link>
      </section>

      {(profilesError || actionError) && (
        <div
          role="alert"
          className="p-gutter-md rounded-lg bg-light-error-container border border-light-error/30 text-light-on-error-container font-body text-body-md"
        >
          {actionError || profilesError}
        </div>
      )}

      {profilesLoading && profiles.length === 0 ? (
        <section className="bg-light-surface-container-lowest rounded-xl p-gutter-xl border border-light-outline-variant/50 shadow-sm flex items-center justify-center gap-gutter-sm">
          <div className="w-6 h-6 rounded-full border-2 border-primary-soft border-t-light-primary animate-spin" />
          <span className="font-body text-body-md text-light-on-surface-variant">
            Loading learner profiles...
          </span>
        </section>
      ) : profiles.length === 0 ? (
        <section className="bg-light-surface-container-lowest rounded-xl p-gutter-xl border border-light-outline-variant/50 shadow-sm flex flex-col items-center text-center gap-gutter-md">
          <span className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-primary-soft text-light-primary">
            <span className="material-symbols-outlined text-[28px]">group_add</span>
          </span>
          <div className="flex flex-col gap-gutter-xs max-w-md">
            <h2 className="font-headline text-headline-sm text-light-on-surface">
              No Learner Profiles Yet
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Create your first learner profile to track personalized lessons, quizzes, and streaks.
            </p>
          </div>
          <Link
            to="/onboarding"
            className="inline-flex items-center gap-gutter-xs px-gutter-lg py-3 rounded-full bg-light-primary text-light-on-primary shadow-sm hover:bg-light-primary-container font-label text-label-lg"
          >
            <span className="material-symbols-outlined text-[20px]">person_add</span>
            <span>Create First Profile</span>
          </Link>
        </section>
      ) : (
        /* Family Learner Profiles Grid */
        <section className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg items-stretch">
          {profiles.map((profile) => {
            const isActive = profile.id === activeProfileId;
            const isSwitching = switchingId === profile.id;
            const isDeleting = deletingId === profile.id;
            const confirmingDelete = confirmDeleteId === profile.id;
            return (
              <article
                key={profile.id}
                className={`h-full bg-light-surface-container-lowest rounded-xl p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-md ${
                  isActive
                    ? 'border-2 border-light-primary'
                    : 'border border-light-outline-variant/50'
                }`}
              >
                <div className="flex flex-col gap-gutter-md">
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <div className="flex items-center gap-gutter-sm">
                      <img
                        src={profile.avatar}
                        onError={(e) => {
                          if (profile.fallbackAvatar) {
                            e.currentTarget.src = profile.fallbackAvatar;
                          }
                        }}
                        alt={profile.name}
                        className="w-14 h-14 rounded-full object-cover border border-light-outline-variant/50"
                      />
                      <div>
                        <h2 className="font-headline text-headline-sm text-light-on-surface">
                          {profile.name}
                        </h2>
                        <p className="font-body text-body-md text-light-on-surface-variant">
                          {profile.category}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1 justify-end">
                      {isActive && (
                        <span className="px-2.5 py-1 rounded-full bg-success-container text-on-success-container font-label text-label-sm">
                          Active
                        </span>
                      )}
                      {profile.kid_safe_mode && (
                        <span className="px-2.5 py-1 rounded-full bg-secondary-soft text-light-secondary font-label text-label-sm">
                          Kid Safe
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col gap-gutter-xs p-gutter-md rounded-lg bg-light-surface-container-low">
                    <p className="font-body text-body-md text-light-on-surface">
                      <strong>Level:</strong> {profile.level}
                    </p>
                    <p className="font-body text-body-md text-light-on-surface">
                      <strong>Language:</strong> {profile.language}
                    </p>
                    <p className="font-body text-body-md text-light-on-surface">
                      <strong>Goals:</strong> {profile.goalsText}
                    </p>
                    <p className="font-body text-body-md text-light-primary tabular-nums">
                      <strong>Progress:</strong> {profile.progressText}
                    </p>
                  </div>

                  <p className="font-body text-body-md text-light-on-surface-variant">
                    Target: {profile.target_language} · {profile.age ? `Age ${profile.age}` : 'All ages'}
                  </p>
                </div>

                <div className="flex flex-col gap-gutter-xs pt-gutter-sm border-t border-light-outline-variant/40">
                  <div className="flex items-center gap-gutter-sm">
                    {isActive ? (
                      <button
                        type="button"
                        onClick={() => navigate('/dashboard')}
                        className="flex-1 py-2.5 rounded-full bg-primary-soft text-light-primary font-label text-label-lg"
                      >
                        Continue Learning
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isSwitching}
                        onClick={() => handleSwitchProfile(profile.id)}
                        className="flex-1 py-2.5 rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-60 font-label text-label-lg"
                      >
                        {isSwitching ? 'Switching...' : 'Switch Profile'}
                      </button>
                    )}
                    <button
                      type="button"
                      aria-label={`Edit ${profile.name} profile`}
                      onClick={() => navigate(`/onboarding?edit=${profile.id}`)}
                      className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container-low text-light-on-surface-variant hover:text-light-primary"
                    >
                      <span className="material-symbols-outlined text-[18px]">edit</span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${profile.name} profile`}
                      onClick={() =>
                        setConfirmDeleteId(confirmingDelete ? null : profile.id)
                      }
                      className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container-low text-light-on-surface-variant hover:text-light-error"
                    >
                      <span className="material-symbols-outlined text-[18px]">delete</span>
                    </button>
                  </div>

                  {confirmingDelete && (
                    <div className="flex items-center justify-between gap-gutter-xs p-2 rounded-md bg-light-error-container/50 text-light-on-error-container">
                      <span className="font-label text-label-sm">Delete profile?</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2.5 py-1 rounded-full bg-light-surface-container-lowest font-label text-label-sm text-light-on-surface"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={isDeleting}
                          onClick={() => handleDeleteProfile(profile.id)}
                          className="px-2.5 py-1 rounded-full bg-light-error text-white font-label text-label-sm disabled:opacity-60"
                        >
                          {isDeleting ? 'Deleting...' : 'Confirm'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </section>
      )}

      {/* Parental Controls & Privacy Card */}
      <section className="bg-light-surface-container-lowest rounded-xl p-gutter-lg border border-light-outline-variant/50 shadow-sm flex flex-col gap-gutter-md">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
          <div className="flex items-start gap-gutter-md">
            <span className="inline-flex items-center justify-center w-11 h-11 rounded-md bg-success-container text-on-success-container shrink-0">
              <span className="material-symbols-outlined text-[24px]">shield_person</span>
            </span>
            <div className="flex flex-col gap-gutter-xs">
              <h2 className="font-title text-title-md text-light-on-surface">
                Separate Progress &amp; Parental Controls
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
                Each learner&apos;s progress and chat history remain separate. Children&apos;s personal information is kept minimal with parental controls enabled.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setControlsExpanded((prev) => !prev)}
            className="px-gutter-lg py-2.5 rounded-full bg-light-surface-container-low border border-light-outline-variant text-light-on-surface font-label text-label-lg hover:border-light-primary shrink-0"
          >
            {controlsExpanded ? 'Hide Controls' : 'Manage Controls'}
          </button>
        </div>

        {controlsExpanded && (
          <div className="pt-gutter-md border-t border-light-outline-variant/40 flex flex-col gap-gutter-md">
            {profiles.length > 0 ? (
              <div className="flex flex-col gap-gutter-xs">
                {profiles.map((prof) => (
                  <div
                    key={prof.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm p-gutter-sm rounded-lg bg-light-surface-container-low"
                  >
                    <label className="inline-flex items-center gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(prof.kid_safe_mode)}
                        disabled={savingKidSafeId === prof.id}
                        onChange={() => handleToggleKidSafe(prof)}
                        className="w-4 h-4 rounded-sm border-light-outline-variant text-light-primary focus:ring-light-primary"
                      />
                      <span className="font-body text-body-md text-light-on-surface">
                        Kid-Safe AI content filter for <strong>{prof.name}</strong> ({prof.category})
                      </span>
                    </label>
                    <span
                      className={`px-3 py-1 rounded-full font-label text-label-sm self-start sm:self-auto ${
                        prof.kid_safe_mode
                          ? 'bg-success-container text-on-success-container'
                          : 'bg-light-surface-container text-light-on-surface-variant'
                      }`}
                    >
                      {savingKidSafeId === prof.id
                        ? 'Saving...'
                        : prof.kid_safe_mode
                        ? 'Kid-Safe Filter: Enabled'
                        : 'Kid-Safe Filter: Standard'}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="font-body text-body-md text-light-on-surface-variant">
                Create a learner profile to configure Kid-Safe AI guardrails.
              </p>
            )}

            {privacyFeedback && (
              <p className="p-gutter-sm rounded-md bg-success-container/60 text-on-success-container font-label text-label-sm">
                {privacyFeedback}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant/30">
              <div className="flex flex-wrap items-center gap-gutter-sm">
                <button
                  type="button"
                  disabled={exportingData}
                  onClick={handleExportData}
                  className="inline-flex items-center gap-1.5 px-gutter-md py-2 rounded-full bg-primary-soft text-light-primary font-label text-label-sm hover:opacity-90 disabled:opacity-60"
                >
                  <span className="material-symbols-outlined text-[16px]">download</span>
                  <span>{exportingData ? 'Exporting...' : 'Export My Data (JSON)'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowDeleteAccount((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 px-gutter-md py-2 rounded-full bg-light-error-container/60 text-light-on-error-container font-label text-label-sm hover:opacity-90"
                >
                  <span className="material-symbols-outlined text-[16px]">delete_forever</span>
                  <span>Delete Account</span>
                </button>
              </div>
              {activeProfile?.id && (
                <span className="font-body text-label-sm text-light-on-surface-variant">
                  Active profile: {activeProfile.name}
                </span>
              )}
            </div>

            {showDeleteAccount && (
              <form
                onSubmit={handleDeleteAccount}
                className="p-gutter-md rounded-lg bg-light-error-container/40 border border-light-error/30 flex flex-col gap-gutter-sm"
              >
                <p className="font-body text-body-md text-light-on-error-container">
                  Permanently delete your SpeakMate AI account and all learner profiles and progress. Enter your password to confirm:
                </p>
                <div className="flex flex-col sm:flex-row gap-gutter-sm">
                  <input
                    type="password"
                    value={deletePassword}
                    onChange={(e) => setDeletePassword(e.target.value)}
                    placeholder="Enter account password"
                    aria-label="Confirm password for account deletion"
                    className="flex-1 px-gutter-md py-2 rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md outline-none focus:border-light-error"
                  />
                  <button
                    type="submit"
                    disabled={deletingAccount}
                    className="px-gutter-lg py-2 rounded-full bg-light-error text-white font-label text-label-sm disabled:opacity-60"
                  >
                    {deletingAccount ? 'Deleting...' : 'Confirm Permanent Deletion'}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </section>
    </AppShell>
  );
}

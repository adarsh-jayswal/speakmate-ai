import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import AuthLayout from '../../layouts/AuthLayout';
import InputField from '../../components/ui/InputField';
import { useAuth } from '../../context/AuthContext';
import { resetPasswordWithToken } from '../../services/authService';

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const tokenFromUrl = (searchParams.get('token') || '').trim();
  const { clearLocalAuth } = useAuth();

  const [manualToken, setManualToken] = useState(tokenFromUrl);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [pwdError, setPwdError] = useState('');
  const [confirmError, setConfirmError] = useState('');
  const [apiError, setApiError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const effectiveToken = tokenFromUrl || manualToken.trim();

  const handleSubmit = async (e) => {
    e.preventDefault();
    let valid = true;
    setApiError('');

    if (!effectiveToken) {
      setApiError('A valid password reset link token is required. Please use the link from your email.');
      valid = false;
    }

    if (!newPassword) {
      setPwdError('New password is required.');
      valid = false;
    } else if (newPassword.length < 8) {
      setPwdError('Password must be at least 8 characters.');
      valid = false;
    } else {
      setPwdError('');
    }

    if (!confirmPassword) {
      setConfirmError('Please confirm your new password.');
      valid = false;
    } else if (newPassword !== confirmPassword) {
      setConfirmError('Passwords do not match.');
      valid = false;
    } else {
      setConfirmError('');
    }

    if (!valid) return;

    setSubmitting(true);
    try {
      await resetPasswordWithToken({
        token: effectiveToken,
        newPassword,
      });
      clearLocalAuth();
      setIsSuccess(true);
    } catch (err) {
      setApiError(
        err.message || 'Password reset link is invalid, expired, or has already been used.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout showBackToLogin cardMaxWidth="sm:max-w-[460px]">
      {!isSuccess ? (
        <div>
          <div className="text-center mb-gutter-md sm:mb-gutter-lg">
            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-lg bg-primary-soft text-light-primary flex items-center justify-center mx-auto mb-gutter-sm sm:mb-gutter-md">
              <span className="material-symbols-outlined text-[24px] sm:text-[26px]">
                key
              </span>
            </div>
            <h1 className="font-headline text-headline-lg-mobile sm:text-headline-lg text-light-on-surface mb-1.5">
              Reset Password
            </h1>
            <p className="text-body-md sm:text-body-lg text-light-on-surface-variant">
              Create a strong new password for your account.
            </p>
          </div>

          {apiError && (
            <div className="p-3 rounded-md bg-light-error-container text-light-error text-label-sm font-label mb-gutter-md flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px]">error</span>
              <span>{apiError}</span>
            </div>
          )}

          <form noValidate onSubmit={handleSubmit} className="space-y-gutter-md">
            {!tokenFromUrl && (
              <InputField
                id="reset-token"
                type="text"
                label="Reset Token"
                icon="vpn_key"
                required
                placeholder="Paste reset token from your email"
                value={manualToken}
                onChange={(e) => setManualToken(e.target.value)}
              />
            )}

            <InputField
              id="new-password"
              type={showNew ? 'text' : 'password'}
              label="New Password"
              icon="lock"
              required
              placeholder="Enter new password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              error={pwdError}
              rightAction={
                <button
                  type="button"
                  onClick={() => setShowNew((prev) => !prev)}
                  aria-label="Toggle new password visibility"
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-sm text-light-on-surface-variant hover:text-light-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                >
                  <span className="material-symbols-outlined text-[20px]">
                    {showNew ? 'visibility_off' : 'visibility'}
                  </span>
                </button>
              }
            />

            <InputField
              id="confirm-new-password"
              type={showConfirm ? 'text' : 'password'}
              label="Confirm New Password"
              icon="lock_reset"
              required
              placeholder="Re-enter new password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              error={confirmError}
              rightAction={
                <button
                  type="button"
                  onClick={() => setShowConfirm((prev) => !prev)}
                  aria-label="Toggle confirm new password visibility"
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-sm text-light-on-surface-variant hover:text-light-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                >
                  <span className="material-symbols-outlined text-[20px]">
                    {showConfirm ? 'visibility_off' : 'visibility'}
                  </span>
                </button>
              }
            />

            {/* Password Hint */}
            <div className="p-3 rounded-md bg-light-surface-container-low border border-light-outline-variant/40 flex items-center gap-2 text-label-sm font-label text-light-on-surface-variant">
              <span className="material-symbols-outlined text-[17px] text-light-secondary">
                info
              </span>
              <span>Use at least 8 characters with letters and numbers.</span>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 px-6 rounded-md bg-light-primary text-light-on-primary text-label-lg font-label hover:bg-light-primary-container transition-colors duration-state-change shadow-sm flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              <span>{submitting ? 'Updating...' : 'Update Password'}</span>
              <span className="material-symbols-outlined text-[18px]">check</span>
            </button>
          </form>
        </div>
      ) : (
        <div className="text-center">
          <div className="w-14 h-14 rounded-full bg-success-container text-on-success-container flex items-center justify-center mx-auto mb-gutter-md">
            <span className="material-symbols-outlined text-[30px]">verified</span>
          </div>
          <h2 className="font-headline text-headline-md text-light-on-surface mb-2">
            Password Updated!
          </h2>
          <p className="text-body-md text-light-on-surface-variant mb-gutter-lg">
            Your password has been reset successfully. All prior sessions have been signed out.
          </p>
          <Link
            to="/login"
            className="w-full py-3.5 px-6 rounded-md bg-light-primary text-light-on-primary text-label-lg font-label hover:bg-light-primary-container transition-colors duration-state-change shadow-sm flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2"
          >
            <span>Continue to Login</span>
            <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
          </Link>
        </div>
      )}
    </AuthLayout>
  );
}

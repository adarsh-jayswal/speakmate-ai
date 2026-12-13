import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import AuthLayout from '../../layouts/AuthLayout';
import { useAuth } from '../../context/AuthContext';
import { getDevOutbox, resendVerificationEmail } from '../../services/authService';

export default function EmailVerificationPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const tokenFromUrl = (searchParams.get('token') || '').trim();

  const { user, isAuthenticated, isEmailVerified, verifyEmail, refreshUser } = useAuth();
  const displayEmail = user?.email || 'your email address';

  const [verifying, setVerifying] = useState(Boolean(tokenFromUrl));
  const [verifyError, setVerifyError] = useState('');
  const [verifySuccess, setVerifySuccess] = useState('');
  const [resending, setResending] = useState(false);
  const [resentMessage, setResentMessage] = useState('');
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [devVerifyLink, setDevVerifyLink] = useState('');

  const handledTokenRef = useRef('');

  useEffect(() => {
    if (!tokenFromUrl || handledTokenRef.current === tokenFromUrl) {
      return;
    }
    handledTokenRef.current = tokenFromUrl;

    let cancelled = false;
    (async () => {
      setVerifying(true);
      setVerifyError('');
      try {
        const res = await verifyEmail(tokenFromUrl);
        if (!cancelled) {
          setVerifySuccess(
            res?.message || 'Email verified successfully! Your learning workspace is unlocked.'
          );
          setDevVerifyLink('');
        }
      } catch (err) {
        if (!cancelled) {
          setVerifyError(
            err.message || 'Verification link is invalid, expired, or has already been used.'
          );
        }
      } finally {
        if (!cancelled) {
          setVerifying(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [tokenFromUrl, verifyEmail]);

  useEffect(() => {
    if (!import.meta.env.DEV || isEmailVerified || tokenFromUrl) return;
    let cancelled = false;
    (async () => {
      try {
        const outbox = await getDevOutbox(user?.email || '');
        const match = (outbox?.messages || []).find(
          (m) => m.purpose === 'email_verification' && m.action_url
        );
        if (!cancelled && match?.action_url) {
          const parsed = new URL(match.action_url, window.location.origin);
          setDevVerifyLink(`${parsed.pathname}${parsed.search}`);
        }
      } catch {
        // Ignore dev outbox lookup failures
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isEmailVerified, tokenFromUrl, user?.email, resentMessage]);

  const handleResend = async () => {
    setResending(true);
    setVerifyError('');
    setResentMessage('');
    try {
      const res = await resendVerificationEmail(user?.email || undefined);
      setResentMessage(res?.message || 'Verification email resent! Check your inbox.');
    } catch (err) {
      setVerifyError(err.message || 'Could not resend verification email.');
    } finally {
      setResending(false);
    }
  };

  const handleContinue = async () => {
    setVerifyError('');
    if (isEmailVerified) {
      navigate('/onboarding');
      return;
    }
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    setCheckingStatus(true);
    try {
      const updatedUser = await refreshUser();
      if (updatedUser?.email_verified) {
        navigate('/onboarding');
      } else {
        setVerifyError('Please open your verification link first to unlock your learning account.');
      }
    } catch (err) {
      setVerifyError(err.message || 'Please verify your email address before continuing.');
    } finally {
      setCheckingStatus(false);
    }
  };

  return (
    <AuthLayout showBackToLogin cardMaxWidth="sm:max-w-[460px]" cardExtraClass="text-center">
      {/* Icon Badge */}
      <div className="w-13 h-13 sm:w-14 sm:h-14 rounded-full bg-primary-soft text-light-primary flex items-center justify-center mx-auto mb-gutter-md p-3">
        <span className="material-symbols-outlined text-[28px] sm:text-[30px]">
          {isEmailVerified ? 'verified' : 'mark_email_unread'}
        </span>
      </div>

      {/* Heading & Message */}
      <h1 className="font-headline text-headline-lg-mobile sm:text-headline-lg text-light-on-surface mb-2">
        {isEmailVerified ? 'Email Verified!' : 'Verify Your Email'}
      </h1>
      <p className="text-body-md sm:text-body-lg text-light-on-surface-variant mb-gutter-lg">
        {isEmailVerified ? (
          <>
            Your email{' '}
            <span className="font-semibold text-light-on-surface">{displayEmail}</span> is
            verified and ready for learning.
          </>
        ) : (
          <>
            We&apos;ve sent a verification link to{' '}
            <span className="font-semibold text-light-on-surface">{displayEmail}</span>.
            Please click the link in your inbox to activate your account.
          </>
        )}
      </p>

      {/* Verifying Spinner */}
      {verifying && (
        <div className="p-3 rounded-md bg-light-surface-container-low border border-light-outline-variant/40 text-body-sm text-light-on-surface-variant mb-gutter-md flex items-center justify-center gap-2">
          <div className="w-4 h-4 rounded-full border-2 border-primary-soft border-t-light-primary animate-spin" />
          <span>Verifying your email link...</span>
        </div>
      )}

      {/* Verification Success Banner */}
      {(verifySuccess || isEmailVerified) && !verifying && (
        <div className="p-3 rounded-md bg-success-container text-on-success-container text-label-sm font-label mb-gutter-md flex items-center justify-center gap-2">
          <span className="material-symbols-outlined text-[18px]">check_circle</span>
          <span>{verifySuccess || 'Your email has been verified.'}</span>
        </div>
      )}

      {/* Resend Feedback Banner */}
      {resentMessage && !verifyError && (
        <div className="p-3 rounded-md bg-success-container text-on-success-container text-label-sm font-label mb-gutter-md flex items-center justify-center gap-2">
          <span className="material-symbols-outlined text-[18px]">check_circle</span>
          <span>{resentMessage}</span>
        </div>
      )}

      {/* Error Banner */}
      {verifyError && (
        <div className="p-3 rounded-md bg-light-error-container text-light-error text-label-sm font-label mb-gutter-md flex items-center justify-center gap-2">
          <span className="material-symbols-outlined text-[18px]">error</span>
          <span>{verifyError}</span>
        </div>
      )}

      {/* Local Non-Production Dev Inbox Helper (never rendered in production builds) */}
      {import.meta.env.DEV && devVerifyLink && !isEmailVerified && (
        <div className="p-3 rounded-md bg-secondary-soft/60 border border-light-secondary/20 text-left mb-gutter-md">
          <p className="text-label-sm font-label text-light-on-surface mb-1">
            Local Dev Testing Outbox (SMTP off):
          </p>
          <Link
            to={devVerifyLink}
            className="text-label-sm font-label text-light-secondary hover:underline break-all"
          >
            Click to verify {displayEmail}
          </Link>
        </div>
      )}

      {/* Continue Button */}
      <button
        type="button"
        onClick={handleContinue}
        disabled={verifying || checkingStatus}
        className="w-full py-3.5 px-6 rounded-md bg-light-primary text-light-on-primary text-label-lg font-label hover:bg-light-primary-container transition-colors duration-state-change shadow-sm flex items-center justify-center gap-2 mb-gutter-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 disabled:opacity-60 disabled:cursor-not-allowed"
      >
        <span>
          {checkingStatus
            ? 'Checking Verification...'
            : isEmailVerified
            ? 'Continue to Onboarding'
            : 'I Have Verified — Continue'}
        </span>
        <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
      </button>

      {/* Resend Verification Option */}
      {!isEmailVerified && (
        <p className="text-body-md text-light-on-surface-variant">
          Didn&apos;t receive the email?
          <button
            type="button"
            onClick={handleResend}
            disabled={resending}
            className="text-label-lg font-label text-light-secondary hover:underline ml-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary rounded-sm disabled:opacity-60"
          >
            {resending ? 'Sending...' : 'Resend verification'}
          </button>
        </p>
      )}
    </AuthLayout>
  );
}

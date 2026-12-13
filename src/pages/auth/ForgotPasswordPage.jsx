import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import AuthLayout from '../../layouts/AuthLayout';
import InputField from '../../components/ui/InputField';
import { getDevOutbox, requestPasswordReset } from '../../services/authService';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [apiMessage, setApiMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sentEmail, setSentEmail] = useState('');
  const [devResetLink, setDevResetLink] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = email.trim();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!trimmed) {
      setError('Email address is required.');
      return;
    }
    if (!emailRegex.test(trimmed)) {
      setError('Please enter a valid email address.');
      return;
    }

    setError('');
    setSubmitting(true);
    setDevResetLink('');
    try {
      const res = await requestPasswordReset(trimmed);
      setApiMessage(
        res?.message ||
          'If an account with that email exists, password reset instructions have been sent.'
      );
      setSentEmail(trimmed);

      if (import.meta.env.DEV) {
        try {
          const outbox = await getDevOutbox(trimmed);
          const match = (outbox?.messages || []).find(
            (m) => m.purpose === 'password_reset' && m.action_url
          );
          if (match?.action_url) {
            const parsed = new URL(match.action_url, window.location.origin);
            setDevResetLink(`${parsed.pathname}${parsed.search}`);
          }
        } catch {
          // Ignore dev outbox lookup failures
        }
      }
    } catch (err) {
      setError(err.message || 'Unable to process password reset request. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout showBackToLogin cardMaxWidth="sm:max-w-[460px]">
      {!sentEmail ? (
        <div>
          <div className="text-center mb-gutter-md sm:mb-gutter-lg">
            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-lg bg-primary-soft text-light-primary flex items-center justify-center mx-auto mb-gutter-sm sm:mb-gutter-md">
              <span className="material-symbols-outlined text-[24px] sm:text-[26px]">
                lock_reset
              </span>
            </div>
            <h1 className="font-headline text-headline-lg-mobile sm:text-headline-lg text-light-on-surface mb-1.5">
              Forgot Password?
            </h1>
            <p className="text-body-md sm:text-body-lg text-light-on-surface-variant text-balance">
              No worries. Enter your email and we&apos;ll send you a reset link.
            </p>
          </div>

          <form noValidate onSubmit={handleSubmit} className="space-y-gutter-md">
            <InputField
              id="forgot-email"
              type="email"
              label="Email Address"
              icon="mail"
              required
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={error}
            />

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 px-6 rounded-md bg-light-primary text-light-on-primary text-label-lg font-label hover:bg-light-primary-container transition-colors duration-state-change shadow-sm flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              <span>{submitting ? 'Sending...' : 'Send Reset Link'}</span>
              <span className="material-symbols-outlined text-[18px]">send</span>
            </button>
          </form>

          <div className="text-center mt-gutter-lg">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 text-label-lg font-label text-light-secondary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary rounded-sm"
            >
              <span className="material-symbols-outlined text-[18px]">arrow_back</span>
              <span>Back to Login</span>
            </Link>
          </div>
        </div>
      ) : (
        <div className="text-center">
          <div className="w-14 h-14 rounded-full bg-success-container text-on-success-container flex items-center justify-center mx-auto mb-gutter-md">
            <span className="material-symbols-outlined text-[30px]">
              mark_email_read
            </span>
          </div>
          <h2 className="font-headline text-headline-md text-light-on-surface mb-2">
            Check Your Inbox
          </h2>
          <p className="text-body-md text-light-on-surface-variant mb-gutter-lg">
            {apiMessage || (
              <>
                If an account exists for{' '}
                <span className="font-semibold text-light-on-surface">{sentEmail}</span>, we&apos;ve
                sent password reset instructions.
              </>
            )}
          </p>

          <div className="p-gutter-md rounded-md bg-success-container/60 border border-success/20 text-on-success-container text-label-sm font-label mb-gutter-lg flex items-center justify-center gap-2">
            <span className="material-symbols-outlined text-[18px]">check_circle</span>
            <span>Request submitted for {sentEmail}</span>
          </div>

          {import.meta.env.DEV && devResetLink && (
            <Link
              to={devResetLink}
              className="w-full py-3.5 px-6 rounded-md bg-light-primary text-light-on-primary text-label-lg font-label hover:bg-light-primary-container transition-colors duration-state-change shadow-sm flex items-center justify-center gap-2 mb-gutter-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2"
            >
              <span>Open Reset Password (Dev Link)</span>
              <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
            </Link>
          )}

          <div className="flex flex-col items-center gap-3">
            <Link
              to="/login"
              className="w-full py-3.5 px-6 rounded-md border border-light-outline-variant text-light-on-surface text-label-lg font-label hover:bg-light-surface-container-low transition-colors duration-state-change flex items-center justify-center gap-2"
            >
              <span>Return to Login</span>
            </Link>

            <button
              type="button"
              onClick={() => {
                setSentEmail('');
                setDevResetLink('');
              }}
              className="text-label-lg font-label text-light-secondary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary rounded-sm"
            >
              Try another email address
            </button>
          </div>
        </div>
      )}
    </AuthLayout>
  );
}

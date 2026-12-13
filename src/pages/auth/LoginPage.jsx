import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import AuthLayout from '../../layouts/AuthLayout';
import InputField from '../../components/ui/InputField';
import { useAuth } from '../../context/AuthContext';

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    login,
    rememberMe: savedRememberMe,
    rememberedEmail,
    sessionMessage,
    clearSessionMessage,
  } = useAuth();

  const [email, setEmail] = useState(savedRememberMe ? rememberedEmail : '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(Boolean(savedRememberMe));
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [apiError, setApiError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [googleNotice, setGoogleNotice] = useState('');

  const redirectTarget = location.state?.from || '/dashboard';
  const authNotice =
    sessionMessage ||
    (location.state?.authRequired
      ? 'Please sign in to access your SpeakMate AI dashboard and learning progress.'
      : '');

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmedEmail = email.trim();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    setApiError('');
    setSuccessMsg('');
    setGoogleNotice('');
    clearSessionMessage();
    let valid = true;

    if (!trimmedEmail) {
      setEmailError('Email address is required.');
      valid = false;
    } else if (!emailRegex.test(trimmedEmail)) {
      setEmailError('Please enter a valid email address.');
      valid = false;
    } else {
      setEmailError('');
    }

    if (!password) {
      setPasswordError('Password is required.');
      valid = false;
    } else if (password.length < 6) {
      setPasswordError('Password must be at least 6 characters.');
      valid = false;
    } else {
      setPasswordError('');
    }

    if (!valid) return;

    setSubmitting(true);
    try {
      const loggedUser = await login(trimmedEmail, password, rememberMe);
      setSuccessMsg('Login successful! Redirecting to your learning space...');
      const nextTarget =
        loggedUser && !loggedUser.email_verified ? '/verify-email' : redirectTarget;
      setTimeout(() => navigate(nextTarget, { replace: true }), 250);
    } catch (err) {
      setApiError(
        err.message || 'Incorrect login credentials. Please check your email and password.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleNotice = () => {
    setGoogleNotice(
      'Google Sign-In will be added in a future phase. Please log in or create an account with email and password.'
    );
  };

  return (
    <AuthLayout badgeText="Hindi • English • Hinglish" cardMaxWidth="sm:max-w-[460px]">
      {/* Brand Lockup & Heading */}
      <div className="text-center mb-gutter-md sm:mb-gutter-lg">
        <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-lg bg-primary-soft text-light-primary flex items-center justify-center mx-auto mb-gutter-sm sm:mb-gutter-md">
          <span className="material-symbols-outlined text-[24px] sm:text-[26px]">
            record_voice_over
          </span>
        </div>
        <h1 className="font-headline text-headline-lg-mobile sm:text-headline-lg text-light-on-surface mb-1 sm:mb-1.5">
          Welcome Back!
        </h1>
        <p className="text-body-md sm:text-body-lg text-light-on-surface-variant">
          Continue your language-learning journey.
        </p>
      </div>

      {/* Session / Redirect / Error Alert Banner */}
      {(apiError || authNotice) && (
        <div
          role="alert"
          className="mb-gutter-md p-3.5 rounded-md bg-light-error-container border border-light-error/30 text-light-on-error-container flex items-start gap-2.5"
        >
          <span className="material-symbols-outlined text-[20px] text-light-error shrink-0 mt-0.5">
            error
          </span>
          <div className="text-body-md">
            {apiError || authNotice}
          </div>
        </div>
      )}

      {/* Mock Success Banner */}
      {successMsg && (
        <div
          role="status"
          className="mb-gutter-md p-3 rounded-md bg-success-container text-on-success-container text-label-sm font-label flex items-center gap-2"
        >
          <span className="material-symbols-outlined text-[18px]">check_circle</span>
          <span>{successMsg}</span>
        </div>
      )}

      {/* Login Form */}
      <form id="login-form" noValidate onSubmit={handleSubmit} className="space-y-gutter-md">
        <InputField
          id="login-email"
          type="email"
          label="Email Address"
          icon="mail"
          required
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={emailError}
        />

        <InputField
          id="login-password"
          type={showPassword ? 'text' : 'password'}
          label="Password"
          icon="lock"
          required
          placeholder="Enter your password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={passwordError}
          rightAction={
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label="Toggle password visibility"
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-sm text-light-on-surface-variant hover:text-light-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
            >
              <span className="material-symbols-outlined text-[20px]">
                {showPassword ? 'visibility_off' : 'visibility'}
              </span>
            </button>
          }
        />

        {/* Remember Me & Forgot Password */}
        <div className="flex items-center justify-between pt-0.5">
          <label className="inline-flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="w-4 h-4 rounded-sm border-light-outline-variant text-light-primary focus:ring-light-primary"
            />
            <span className="text-body-md text-light-on-surface-variant">
              Remember Me
            </span>
          </label>
          <Link
            to="/forgot-password"
            className="text-label-lg font-label text-light-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary rounded-sm"
          >
            Forgot Password?
          </Link>
        </div>

        {/* Primary Login Button */}
        <button
          type="submit"
          disabled={submitting}
          className="w-full py-3.5 px-6 rounded-md bg-light-primary text-light-on-primary text-label-lg font-label hover:bg-light-primary-container disabled:opacity-60 transition-colors duration-state-change shadow-sm flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2"
        >
          <span>{submitting ? 'Signing in...' : 'Login'}</span>
          <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
        </button>

        <p className="text-center text-label-sm font-label text-light-on-surface-variant">
          Secured with JWT session authentication · Passwords are never saved locally.
        </p>
      </form>

      {/* Divider */}
      <div className="relative my-gutter-md sm:my-gutter-lg flex items-center">
        <div className="flex-grow border-t border-light-outline-variant/60" />
        <span className="mx-3 text-label-sm font-label text-light-on-surface-variant uppercase tracking-wider">
          or
        </span>
        <div className="flex-grow border-t border-light-outline-variant/60" />
      </div>

      {googleNotice && (
        <p className="mb-gutter-sm text-center text-label-sm font-label text-light-secondary">
          {googleNotice}
        </p>
      )}

      {/* Continue with Google */}
      <button
        type="button"
        onClick={handleGoogleNotice}
        className="w-full py-3 px-4 rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface text-label-lg font-label hover:bg-light-surface-container-low transition-colors duration-state-change flex items-center justify-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
      >
        <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
          />
          <path
            fill="#FBBC05"
            d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
          />
          <path
            fill="#EA4335"
            d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
          />
        </svg>
        <span>Continue with Google</span>
      </button>

      {/* Create Account Link */}
      <p className="text-center text-body-md text-light-on-surface-variant mt-gutter-lg">
        Don&apos;t have an account?
        <Link
          to="/signup"
          className="text-label-lg font-label text-light-secondary hover:underline ml-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary rounded-sm"
        >
          Create Account
        </Link>
      </p>
    </AuthLayout>
  );
}

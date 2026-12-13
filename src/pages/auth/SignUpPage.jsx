import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthLayout from '../../layouts/AuthLayout';
import InputField from '../../components/ui/InputField';
import { useAuth } from '../../context/AuthContext';

export default function SignUpPage() {
  const navigate = useNavigate();
  const { register } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [terms, setTerms] = useState(false);
  const [showPwd, setShowPwd] = useState(false);
  const [showConfirmPwd, setShowConfirmPwd] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [apiError, setApiError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [errors, setErrors] = useState({
    name: '',
    email: '',
    password: '',
    confirm: '',
    terms: '',
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    setApiError('');
    setSuccessMsg('');

    const nextErrors = {
      name: '',
      email: '',
      password: '',
      confirm: '',
      terms: '',
    };
    let valid = true;

    if (!trimmedName) {
      nextErrors.name = 'Full name is required.';
      valid = false;
    } else if (trimmedName.length < 2) {
      nextErrors.name = 'Full name must be at least 2 characters.';
      valid = false;
    }

    if (!trimmedEmail) {
      nextErrors.email = 'Email address is required.';
      valid = false;
    } else if (!emailRegex.test(trimmedEmail)) {
      nextErrors.email = 'Please enter a valid email address.';
      valid = false;
    }

    if (!password) {
      nextErrors.password = 'Password is required.';
      valid = false;
    } else if (password.length < 8) {
      nextErrors.password = 'Password must be at least 8 characters.';
      valid = false;
    }

    if (!confirmPassword) {
      nextErrors.confirm = 'Please confirm your password.';
      valid = false;
    } else if (password !== confirmPassword) {
      nextErrors.confirm = 'Passwords do not match.';
      valid = false;
    }

    if (!terms) {
      nextErrors.terms = 'Please accept the Terms and Conditions to continue.';
      valid = false;
    }

    setErrors(nextErrors);
    if (!valid) return;

    setSubmitting(true);
    try {
      await register(trimmedName, trimmedEmail, password);
      setSuccessMsg('Account created! Setting up your learning space...');
      setTimeout(() => navigate('/verify-email', { replace: true }), 250);
    } catch (err) {
      setApiError(err.message || 'Could not create your account. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout badgeText="Free to Start" cardMaxWidth="sm:max-w-[480px]">
      {/* Brand Lockup & Heading */}
      <div className="text-center mb-gutter-md sm:mb-gutter-lg">
        <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-lg bg-primary-soft text-light-primary flex items-center justify-center mx-auto mb-gutter-sm sm:mb-gutter-md">
          <span className="material-symbols-outlined text-[24px] sm:text-[26px]">
            person_add
          </span>
        </div>
        <h1 className="font-headline text-headline-lg-mobile sm:text-headline-lg text-light-on-surface mb-1 sm:mb-1.5">
          Create Your Account
        </h1>
        <p className="text-body-md sm:text-body-lg text-light-on-surface-variant">
          Start learning languages from zero with your AI teacher.
        </p>
      </div>

      {apiError && (
        <div
          role="alert"
          className="mb-gutter-md p-3.5 rounded-md bg-light-error-container border border-light-error/30 text-light-on-error-container flex items-start gap-2.5"
        >
          <span className="material-symbols-outlined text-[20px] text-light-error shrink-0 mt-0.5">
            error
          </span>
          <div className="text-body-md">{apiError}</div>
        </div>
      )}

      {successMsg && (
        <div
          role="status"
          className="mb-gutter-md p-3 rounded-md bg-success-container text-on-success-container text-label-sm font-label flex items-center gap-2"
        >
          <span className="material-symbols-outlined text-[18px]">check_circle</span>
          <span>{successMsg}</span>
        </div>
      )}

      {/* Sign Up Form */}
      <form id="signup-form" noValidate onSubmit={handleSubmit} className="space-y-3.5 sm:space-y-gutter-md">
        <InputField
          id="signup-name"
          type="text"
          label="Full Name"
          icon="person"
          required
          placeholder="Arjun Sharma"
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={errors.name}
        />

        <InputField
          id="signup-email"
          type="email"
          label="Email Address"
          icon="mail"
          required
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={errors.email}
        />

        <InputField
          id="signup-password"
          type={showPwd ? 'text' : 'password'}
          label="Password"
          icon="lock"
          required
          placeholder="Create a strong password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
          rightAction={
            <button
              type="button"
              onClick={() => setShowPwd((prev) => !prev)}
              aria-label="Toggle password visibility"
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-sm text-light-on-surface-variant hover:text-light-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
            >
              <span className="material-symbols-outlined text-[20px]">
                {showPwd ? 'visibility_off' : 'visibility'}
              </span>
            </button>
          }
        />

        <InputField
          id="signup-confirm-password"
          type={showConfirmPwd ? 'text' : 'password'}
          label="Confirm Password"
          icon="lock_reset"
          required
          placeholder="Re-enter your password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          error={errors.confirm}
          rightAction={
            <button
              type="button"
              onClick={() => setShowConfirmPwd((prev) => !prev)}
              aria-label="Toggle confirm password visibility"
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-sm text-light-on-surface-variant hover:text-light-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
            >
              <span className="material-symbols-outlined text-[20px]">
                {showConfirmPwd ? 'visibility_off' : 'visibility'}
              </span>
            </button>
          }
        />

        {/* Terms and Conditions */}
        <div>
          <label className="flex items-start gap-2.5 cursor-pointer select-none pt-1">
            <input
              id="signup-terms"
              type="checkbox"
              checked={terms}
              onChange={(e) => setTerms(e.target.checked)}
              className="w-4 h-4 mt-0.5 rounded-sm border-light-outline-variant text-light-primary focus:ring-light-primary"
            />
            <span className="text-body-md text-light-on-surface-variant">
              I agree to the{' '}
              <a
                href="#terms"
                onClick={(e) => e.preventDefault()}
                className="text-light-primary hover:underline font-semibold"
              >
                Terms and Conditions
              </a>{' '}
              and{' '}
              <a
                href="#privacy"
                onClick={(e) => e.preventDefault()}
                className="text-light-primary hover:underline font-semibold"
              >
                Privacy Policy
              </a>
              .
            </span>
          </label>
          {errors.terms && (
            <p className="mt-1.5 text-label-sm font-label text-light-error flex items-center gap-1">
              <span className="material-symbols-outlined text-[15px]">error</span>
              <span>{errors.terms}</span>
            </p>
          )}
        </div>

        {/* Primary Create Account Button */}
        <button
          type="submit"
          disabled={submitting}
          className="w-full py-3.5 px-6 rounded-md bg-light-primary text-light-on-primary text-label-lg font-label hover:bg-light-primary-container disabled:opacity-60 transition-colors duration-state-change shadow-sm flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2"
        >
          <span>{submitting ? 'Creating Account...' : 'Create Account'}</span>
          <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
        </button>
      </form>

      {/* Login Link */}
      <p className="text-center text-body-md text-light-on-surface-variant mt-gutter-lg">
        Already have an account?
        <Link
          to="/login"
          className="text-label-lg font-label text-light-secondary hover:underline ml-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary rounded-sm"
        >
          Login
        </Link>
      </p>
    </AuthLayout>
  );
}

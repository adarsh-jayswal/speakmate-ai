import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export default function ProtectedRoute({ children }) {
  const { isAuthenticated, isEmailVerified, authLoading } = useAuth();
  const location = useLocation();

  if (authLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-light-surface text-light-on-surface gap-gutter-sm px-gutter-md">
        <div className="w-10 h-10 rounded-full border-4 border-primary-soft border-t-light-primary animate-spin" />
        <p className="font-body text-body-md text-light-on-surface-variant">
          Verifying your session...
        </p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <Navigate
        to="/login"
        replace
        state={{
          from: `${location.pathname}${location.search}`,
          authRequired: true,
        }}
      />
    );
  }

  if (!isEmailVerified) {
    return (
      <Navigate
        to="/verify-email"
        replace
        state={{
          from: `${location.pathname}${location.search}`,
          verificationRequired: true,
        }}
      />
    );
  }

  return children;
}

import React from 'react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error) {
    if (import.meta.env.DEV) {
      // Keep console details strictly out of production builds
      console.error('Unhandled UI error caught by ErrorBoundary:', error);
    }
  }

  handleReload = () => {
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="min-h-screen flex items-center justify-center bg-light-surface px-gutter-md py-gutter-xl text-light-on-surface"
        >
          <div className="max-w-md w-full bg-light-surface-container-lowest rounded-xl p-gutter-xl border border-light-outline-variant/60 shadow-sm text-center flex flex-col items-center gap-gutter-md">
            <div className="w-14 h-14 rounded-full bg-light-error-container text-light-error flex items-center justify-center">
              <span className="material-symbols-outlined text-[28px]" aria-hidden="true">
                error_outline
              </span>
            </div>
            <h1 className="font-headline text-headline-md text-light-on-surface">
              Something went wrong
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
              A temporary display or network loading error occurred. Reloading the page usually restores your session safely.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-gutter-sm pt-gutter-xs">
              <button
                type="button"
                onClick={this.handleReload}
                className="px-gutter-lg py-2.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container transition-colors"
              >
                Reload Page
              </button>
              <a
                href="/"
                className="px-gutter-lg py-2.5 rounded-full bg-light-surface-container-low border border-light-outline-variant text-light-on-surface font-label text-label-lg hover:border-light-primary transition-colors"
              >
                Back to Home
              </a>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

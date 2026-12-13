import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageContext';
import { LearningProvider } from './context/LearningContext';
import ErrorBoundary from './components/common/ErrorBoundary';
import ProtectedRoute from './components/common/ProtectedRoute';

// General pages (lazy-loaded route chunks)
const WelcomeLandingPage = lazy(() => import('./pages/general/WelcomeLandingPage'));
const StudentOnboardingPage = lazy(() => import('./pages/general/StudentOnboardingPage'));
const ChooseYourLanguagePage = lazy(() => import('./pages/general/ChooseYourLanguagePage'));

// Auth pages
const LoginPage = lazy(() => import('./pages/auth/LoginPage'));
const SignUpPage = lazy(() => import('./pages/auth/SignUpPage'));
const ForgotPasswordPage = lazy(() => import('./pages/auth/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('./pages/auth/ResetPasswordPage'));
const EmailVerificationPage = lazy(() => import('./pages/auth/EmailVerificationPage'));

// Dashboard & Profile pages
const MainStudentDashboardPage = lazy(() => import('./pages/dashboard/MainStudentDashboardPage'));
const MyProgressPage = lazy(() => import('./pages/dashboard/MyProgressPage'));
const MultipleLearnerProfilesPage = lazy(() => import('./pages/dashboard/MultipleLearnerProfilesPage'));

// Learning pages
const AiSpeakingPartnerPage = lazy(() => import('./pages/learning/AiSpeakingPartnerPage'));
const LearnFromZeroPage = lazy(() => import('./pages/learning/LearnFromZeroPage'));
const AskTeacherPage = lazy(() => import('./pages/learning/AskTeacherPage'));
const TranslatorPage = lazy(() => import('./pages/learning/TranslatorPage'));
const HomeworkPage = lazy(() => import('./pages/learning/HomeworkPage'));
const GrammarVocabularyPage = lazy(() => import('./pages/learning/GrammarVocabularyPage'));
const WritingPage = lazy(() => import('./pages/learning/WritingPage'));
const DailyPracticePage = lazy(() => import('./pages/learning/DailyPracticePage'));

function RouteLoadingFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="min-h-screen flex flex-col items-center justify-center bg-light-surface text-light-on-surface gap-gutter-sm px-gutter-md"
    >
      <div className="w-10 h-10 rounded-full border-4 border-primary-soft border-t-light-primary animate-spin" />
      <p className="font-body text-body-md text-light-on-surface-variant">
        Loading SpeakMate AI...
      </p>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <LanguageProvider>
          <LearningProvider>
            <BrowserRouter>
              <Suspense fallback={<RouteLoadingFallback />}>
                <Routes>
              <Route path="/" element={<WelcomeLandingPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/signup" element={<SignUpPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />
              <Route path="/verify-email" element={<EmailVerificationPage />} />

              <Route
                path="/onboarding"
                element={
                  <ProtectedRoute>
                    <StudentOnboardingPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/choose-language"
                element={
                  <ProtectedRoute>
                    <ChooseYourLanguagePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute>
                    <MainStudentDashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/speaking-partner"
                element={
                  <ProtectedRoute>
                    <AiSpeakingPartnerPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/learn-from-zero"
                element={
                  <ProtectedRoute>
                    <LearnFromZeroPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/ask-teacher"
                element={
                  <ProtectedRoute>
                    <AskTeacherPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/translator"
                element={
                  <ProtectedRoute>
                    <TranslatorPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/homework"
                element={
                  <ProtectedRoute>
                    <HomeworkPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/grammar-vocabulary"
                element={
                  <ProtectedRoute>
                    <GrammarVocabularyPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/writing"
                element={
                  <ProtectedRoute>
                    <WritingPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/daily-practice"
                element={
                  <ProtectedRoute>
                    <DailyPracticePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/progress"
                element={
                  <ProtectedRoute>
                    <MyProgressPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/profiles"
                element={
                  <ProtectedRoute>
                    <MultipleLearnerProfilesPage />
                  </ProtectedRoute>
                }
              />
                <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </Suspense>
            </BrowserRouter>
          </LearningProvider>
        </LanguageProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}

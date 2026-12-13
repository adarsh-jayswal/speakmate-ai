import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ASSETS } from '../../data/assets';

const FEATURES = [
  {
    icon: 'abc',
    bg: 'bg-primary-soft text-light-primary',
    title: 'Learn from Zero.',
    desc: 'Start with alphabets, phonics, and everyday words with visual cards and clear audio.',
  },
  {
    icon: 'mic',
    bg: 'bg-secondary-soft text-light-secondary',
    title: 'Practice Speaking.',
    desc: 'Have real voice or text conversations with a patient AI partner that corrects mistakes gently.',
  },
  {
    icon: 'spellcheck',
    bg: 'bg-success-container text-on-success-container',
    title: 'Improve Grammar.',
    desc: 'Understand tenses, parts of speech, and sentence formation with simple Hindi explanations.',
  },
  {
    icon: 'menu_book',
    bg: 'bg-accent-warm-container text-on-accent-warm-container',
    title: 'Get Homework Help.',
    desc: 'Snap a photo or type your school question to learn the step-by-step reasoning behind the answer.',
  },
  {
    icon: 'g_translate',
    bg: 'bg-primary-soft text-light-primary',
    title: 'Learn in Hindi + English.',
    desc: 'Ask doubts in Hindi, English, or Hinglish anytime and switch your preferred language in one tap.',
  },
  {
    icon: 'psychology',
    bg: 'bg-secondary-soft text-light-secondary',
    title: 'AI-Powered Personal Teacher.',
    desc: 'Personalized lessons, daily streaks, and tailored feedback for kids, students, and adults.',
  },
];

const STEPS = [
  {
    num: 1,
    badgeClass: 'bg-primary-soft text-light-primary',
    title: 'Create Your Profile.',
    desc: 'Tell us your name and whether you are in school, college, or learning for work.',
  },
  {
    num: 2,
    badgeClass: 'bg-secondary-soft text-light-secondary',
    title: 'Choose Your Learning Level.',
    desc: 'Pick from Complete Beginner to Advanced, and choose Hindi, English, or Both.',
  },
  {
    num: 3,
    badgeClass: 'bg-success-container text-on-success-container',
    title: 'Start Learning with Your AI Teacher.',
    desc: 'Practice speaking, build vocabulary, and get instant, judgment-free guidance every day.',
  },
];

export default function WelcomeLandingPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface font-body antialiased">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 bg-light-surface-container-lowest border-b border-light-outline-variant/50">
        <div className="max-w-7xl mx-auto px-gutter-md md:px-gutter-xl h-16 md:h-20 flex items-center justify-between gap-gutter-md">
          <a href="#home" className="flex items-center gap-gutter-sm shrink-0">
            <span className="inline-flex items-center justify-center w-9 h-9 md:w-10 md:h-10 rounded-md bg-light-primary text-light-on-primary">
              <span className="material-symbols-outlined text-[20px] md:text-[22px] icon-filled">
                record_voice_over
              </span>
            </span>
            <span className="font-headline text-title-md md:text-headline-sm text-light-on-surface">
              SpeakMate AI
            </span>
          </a>

          <nav className="hidden md:flex items-center gap-gutter-xl" aria-label="Primary Navigation">
            <a href="#home" className="font-label text-label-lg text-light-primary">
              Home
            </a>
            <a
              href="#features"
              className="font-label text-label-lg text-light-on-surface-variant hover:text-light-primary transition-colors duration-state-change"
            >
              Features
            </a>
            <a
              href="#how-it-works"
              className="font-label text-label-lg text-light-on-surface-variant hover:text-light-primary transition-colors duration-state-change"
            >
              How It Works
            </a>
            <a
              href="#about"
              className="font-label text-label-lg text-light-on-surface-variant hover:text-light-primary transition-colors duration-state-change"
            >
              About
            </a>
          </nav>

          <div className="flex items-center gap-gutter-xs md:gap-gutter-sm shrink-0">
            <Link
              to="/login"
              className="inline-flex items-center justify-center px-3 md:px-gutter-lg py-2 md:py-2.5 rounded-full bg-light-primary text-light-on-primary shadow-sm hover:bg-light-primary-container transition-colors duration-state-change"
            >
              <span className="font-label text-label-lg">Login / Get Started</span>
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Open navigation menu"
              aria-expanded={mobileMenuOpen}
              className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-full bg-primary-soft text-light-primary"
            >
              <span className="material-symbols-outlined text-[22px]">
                {mobileMenuOpen ? 'close' : 'menu'}
              </span>
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-light-outline-variant/50 bg-light-surface-container-lowest px-gutter-md py-gutter-md flex flex-col gap-gutter-sm">
            <a
              href="#home"
              onClick={() => setMobileMenuOpen(false)}
              className="py-2 font-label text-label-lg text-light-primary"
            >
              Home
            </a>
            <a
              href="#features"
              onClick={() => setMobileMenuOpen(false)}
              className="py-2 font-label text-label-lg text-light-on-surface-variant"
            >
              Features
            </a>
            <a
              href="#how-it-works"
              onClick={() => setMobileMenuOpen(false)}
              className="py-2 font-label text-label-lg text-light-on-surface-variant"
            >
              How It Works
            </a>
            <a
              href="#about"
              onClick={() => setMobileMenuOpen(false)}
              className="py-2 font-label text-label-lg text-light-on-surface-variant"
            >
              About
            </a>
          </div>
        )}
      </header>

      <main id="home" className="flex-1">
        {/* Hero Section */}
        <section className="max-w-7xl mx-auto px-gutter-md md:px-gutter-xl py-gutter-xl md:py-section">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-center">
            <div className="lg:col-span-6 flex flex-col gap-gutter-lg">
              <div className="inline-flex items-center gap-gutter-sm self-start px-3.5 py-1.5 rounded-full bg-secondary-soft text-light-secondary">
                <span className="material-symbols-outlined text-[18px] icon-filled" aria-hidden="true">
                  translate
                </span>
                <span className="font-label text-label-sm">
                  From Learning Your First Word to Speaking Confidently.
                </span>
              </div>

              <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-light-on-surface text-balance">
                Speak English with Confidence.
              </h1>

              <p className="font-body text-body-lg text-light-on-surface-variant max-w-prose text-pretty">
                Your personal AI English teacher that understands Hindi and teaches you English from absolute zero to advanced.
              </p>

              <div className="flex flex-wrap items-center gap-gutter-md pt-gutter-xs">
                <Link
                  to="/signup"
                  className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3.5 rounded-full bg-light-primary text-light-on-primary shadow-sm hover:bg-light-primary-container transition-colors duration-state-change"
                >
                  <span className="font-label text-label-lg">
                    Start Learning – It&apos;s Free
                  </span>
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    arrow_forward
                  </span>
                </Link>

                <a
                  href="#features"
                  className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3.5 rounded-full bg-light-surface-container-lowest text-light-primary border border-light-outline-variant hover:bg-primary-soft transition-colors duration-state-change"
                >
                  <span className="font-label text-label-lg">Explore Features</span>
                </a>
              </div>

              <div className="flex flex-wrap items-center gap-gutter-lg pt-gutter-sm text-light-on-surface-variant">
                <div className="flex items-center gap-gutter-xs">
                  <span className="material-symbols-outlined text-success text-[20px] icon-filled" aria-hidden="true">
                    check_circle
                  </span>
                  <span className="font-body text-body-md">Hindi, English &amp; Hinglish</span>
                </div>
                <div className="flex items-center gap-gutter-xs">
                  <span className="material-symbols-outlined text-success text-[20px] icon-filled" aria-hidden="true">
                    check_circle
                  </span>
                  <span className="font-body text-body-md">Nursery to Working Professionals</span>
                </div>
              </div>
            </div>

            {/* Hero Visual */}
            <div className="lg:col-span-6">
              <div className="bg-light-surface-container-lowest rounded-xl p-gutter-md md:p-gutter-lg border border-light-outline-variant/50 shadow-sm flex flex-col gap-gutter-md">
                <img
                  src={ASSETS.landingHero}
                  alt="Indian learners practicing English with the SpeakMate AI teacher"
                  className="w-full h-64 md:h-80 object-cover rounded-lg"
                />
                <div className="bg-primary-soft rounded-md p-gutter-md flex items-center gap-gutter-md">
                  <img
                    src={ASSETS.mascotUrl}
                    onError={(e) => {
                      e.currentTarget.src = ASSETS.aiTeacherAvatar;
                    }}
                    alt="SpeakMate AI Teacher Mascot"
                    className="w-14 h-14 rounded-full object-cover shrink-0 border border-light-outline-variant/50"
                  />
                  <div className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-sm text-light-primary">
                      SpeakMate AI Teacher
                    </span>
                    <p className="font-body text-body-md text-light-on-surface">
                      &ldquo;Namaste! Aap Hindi ya Hinglish mein kuch bhi pooch sakte hain. Let&apos;s learn together!&rdquo;
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Bilingual Reassurance Banner */}
        <section id="about" className="bg-light-surface-container-low border-y border-light-outline-variant/40 py-gutter-xl">
          <div className="max-w-5xl mx-auto px-gutter-md md:px-gutter-xl text-center flex flex-col items-center gap-gutter-md">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-accent-warm-container text-on-accent-warm-container">
              <span className="material-symbols-outlined text-[16px] icon-filled" aria-hidden="true">
                volunteer_activism
              </span>
              <span className="font-label text-label-sm">No Prior English Required</span>
            </span>
            <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface text-balance">
              &ldquo;English seekhne ke liye pehle se English aana zaroori nahi hai!&rdquo;
            </h2>
            <p className="font-body text-body-lg text-light-on-surface-variant max-w-2xl text-pretty">
              Whether you are starting from ABCD, preparing for school exams, or wanting to speak fluently at work, SpeakMate AI explains every word and rule in simple Hindi and English.
            </p>
          </div>
        </section>

        {/* Feature Highlights */}
        <section id="features" className="max-w-7xl mx-auto px-gutter-md md:px-gutter-xl py-section">
          <div className="flex flex-col gap-gutter-sm max-w-2xl mb-gutter-xl">
            <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface text-balance">
              Everything You Need to Master English
            </h2>
            <p className="font-body text-body-lg text-light-on-surface-variant text-pretty">
              Designed like a friendly personal tutor that adapts to your age, class, and comfort level.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch">
            {FEATURES.map((feat) => (
              <article
                key={feat.title}
                className="h-full bg-light-surface-container-lowest rounded-xl p-gutter-lg border border-light-outline-variant/50 shadow-sm flex flex-col gap-gutter-md"
              >
                <span className={`inline-flex items-center justify-center w-12 h-12 rounded-md ${feat.bg}`}>
                  <span className="material-symbols-outlined text-[24px]">{feat.icon}</span>
                </span>
                <div className="flex flex-col gap-gutter-xs">
                  <h3 className="font-title text-title-lg text-light-on-surface">{feat.title}</h3>
                  <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
                    {feat.desc}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* How It Works (3 Steps) */}
        <section id="how-it-works" className="bg-light-surface-container-low border-t border-light-outline-variant/40 py-section">
          <div className="max-w-7xl mx-auto px-gutter-md md:px-gutter-xl">
            <div className="text-center max-w-2xl mx-auto mb-gutter-xl flex flex-col gap-gutter-sm">
              <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface text-balance">
                How SpeakMate AI Works
              </h2>
              <p className="font-body text-body-lg text-light-on-surface-variant text-pretty">
                Start your English journey in under two minutes with three simple steps.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg items-stretch">
              {STEPS.map((step) => (
                <div
                  key={step.num}
                  className="h-full bg-light-surface-container-lowest rounded-xl p-gutter-lg border border-light-outline-variant/50 shadow-sm flex flex-col gap-gutter-md"
                >
                  <div
                    className={`inline-flex items-center justify-center w-10 h-10 rounded-full font-headline text-title-md tabular-nums ${step.badgeClass}`}
                  >
                    {step.num}
                  </div>
                  <h3 className="font-title text-title-lg text-light-on-surface">{step.title}</h3>
                  <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
                    {step.desc}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-gutter-xl flex justify-center">
              <Link
                to="/signup"
                className="inline-flex items-center justify-center gap-gutter-sm px-gutter-xl py-3.5 rounded-full bg-light-primary text-light-on-primary shadow-sm hover:bg-light-primary-container transition-colors duration-state-change"
              >
                <span className="font-label text-label-lg">
                  Start Learning – It&apos;s Free
                </span>
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-light-surface-container-lowest border-t border-light-outline-variant/50 py-gutter-xl">
        <div className="max-w-7xl mx-auto px-gutter-md md:px-gutter-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-headline text-title-lg text-light-on-surface">
              SpeakMate AI
            </span>
            <span className="font-body text-body-md text-light-on-surface-variant">
              From Learning Your First Word to Speaking Confidently.
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-gutter-lg text-light-on-surface-variant">
            <a href="#features" className="font-body text-body-md hover:text-light-primary">
              Features
            </a>
            <a href="#how-it-works" className="font-body text-body-md hover:text-light-primary">
              How It Works
            </a>
            <a href="#about" className="font-body text-body-md hover:text-light-primary">
              About
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}

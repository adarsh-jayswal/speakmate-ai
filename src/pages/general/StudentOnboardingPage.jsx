import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Logo from '../../components/common/Logo';
import { ASSETS } from '../../data/assets';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useLearning } from '../../context/LearningContext';

const CATEGORIES = [
  { label: 'Nursery / LKG / UKG', icon: 'child_care', iconColor: 'text-light-secondary' },
  { label: 'Class 1–5', icon: 'menu_book', iconColor: 'text-light-primary' },
  { label: 'Class 6–8', icon: 'auto_stories', iconColor: 'text-light-primary' },
  { label: 'Class 9–10', icon: 'edit_note', iconColor: 'text-light-secondary' },
  { label: 'Class 11–12', icon: 'history_edu', iconColor: 'text-light-primary' },
  { label: 'College Student', icon: 'school', iconColor: 'text-light-primary' },
  { label: 'Working Professional', icon: 'work', iconColor: 'text-success' },
  { label: 'Other / Self Learner', icon: 'person', iconColor: 'text-accent-warm' },
];

const LEVELS = [
  { title: 'Complete Beginner', quote: '"I don\'t know English. Teach me from zero."' },
  { title: 'Beginner', quote: '"I know a few English words."' },
  { title: 'Basic Understanding', quote: '"I understand English but cannot speak properly."' },
  { title: 'Intermediate', quote: '"I can speak a little but make mistakes."' },
  { title: 'Advanced', quote: '"I can speak English but want to become fluent."' },
];

const LANG_PREFS = [
  { title: 'Hindi', desc: 'All explanations and instructions in simple Hindi.' },
  { title: 'English', desc: 'Full English immersion for faster fluency.' },
  { title: 'Both Hindi + English', desc: 'Best for learning: English practice with Hindi meanings.' },
];

const GOALS = [
  'Speaking English confidently.',
  'Grammar.',
  'Vocabulary.',
  'Reading.',
  'Writing.',
  'Pronunciation.',
  'School or college homework.',
  'Interview preparation.',
  'Daily conversation.',
];

export default function StudentOnboardingPage() {
  const [searchParams] = useSearchParams();
  const editProfileId = searchParams.get('edit');
  const { user } = useAuth();
  const { language, switchLanguage } = useLanguage();
  const { profiles, createLearnerProfile, updateLearnerProfile } = useLearning();

  const editingProfile = editProfileId
    ? profiles.find((p) => String(p.id) === String(editProfileId))
    : null;

  const [step, setStep] = useState(1);
  const [name, setName] = useState(user?.full_name || '');
  const [age, setAge] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('College Student');
  const [selectedLevel, setSelectedLevel] = useState('Basic Understanding');
  const [selectedLangPref, setSelectedLangPref] = useState('Both Hindi + English');
  const [selectedGoals, setSelectedGoals] = useState([
    'Speaking English confidently.',
    'Interview preparation.',
  ]);
  const [saving, setSaving] = useState(false);
  const [apiError, setApiError] = useState('');

  useEffect(() => {
    if (!editingProfile) return;
    setName(editingProfile.name || '');
    setAge(editingProfile.age != null ? String(editingProfile.age) : '');
    setSelectedCategory(editingProfile.category || 'College Student');
    setSelectedLevel(editingProfile.level || 'Basic Understanding');
    setSelectedLangPref(
      editingProfile.preferred_explanation_language || 'Both Hindi + English'
    );
    setSelectedGoals(
      Array.isArray(editingProfile.goals) && editingProfile.goals.length > 0
        ? editingProfile.goals
        : ['Speaking English confidently.']
    );
  }, [editingProfile]);

  const toggleGoal = (goal) => {
    setSelectedGoals((prev) =>
      prev.includes(goal) ? prev.filter((g) => g !== goal) : [...prev, goal]
    );
  };

  const handleFinishOnboarding = async () => {
    setApiError('');
    const trimmedName = name.trim() || user?.full_name || 'Learner';
    const parsedAge = age ? Number(age) : null;

    if (parsedAge !== null && (Number.isNaN(parsedAge) || parsedAge < 3 || parsedAge > 120)) {
      setApiError('Please enter a valid age between 3 and 120, or leave age empty.');
      return;
    }

    const payload = {
      name: trimmedName,
      age: parsedAge,
      category: selectedCategory,
      level: selectedLevel,
      preferred_explanation_language: selectedLangPref,
      target_language: language || 'English',
      goals: selectedGoals,
    };

    setSaving(true);
    try {
      if (editingProfile) {
        await updateLearnerProfile(editingProfile.id, payload);
      } else {
        await createLearnerProfile(payload);
      }
      if (selectedLangPref === 'English') {
        switchLanguage('English');
      }
      setStep(6);
    } catch (err) {
      setApiError(err.message || 'Unable to save learner profile. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const progressWidth = step <= 5 ? `${step * 20}%` : '100%';

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface font-body antialiased">
      {/* Minimal Onboarding Header */}
      <header className="bg-light-surface-container-lowest border-b border-light-outline-variant/50">
        <div className="max-w-4xl mx-auto px-gutter-md md:px-gutter-xl h-16 flex items-center justify-between gap-gutter-md">
          <Logo to="/" asSpan />

          <div className="flex items-center gap-gutter-sm">
            <span className="font-label text-label-sm text-light-on-surface-variant tabular-nums">
              {step <= 5 ? `Step ${step} of 5` : 'Ready!'}
            </span>
            <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-primary-soft text-light-primary font-label text-label-sm">
              Hindi + English
            </span>
          </div>
        </div>
        {/* Progress Bar */}
        <div className="w-full h-1.5 bg-light-surface-container">
          <div
            className="h-1.5 bg-light-primary transition-all duration-surface-enter"
            style={{ width: progressWidth }}
          />
        </div>
      </header>

      {/* Main Centered Wizard */}
      <main className="flex-1 flex items-center justify-center px-gutter-md py-gutter-xl">
        <div className="w-full max-w-3xl bg-light-surface-container-lowest rounded-xl p-gutter-lg md:p-gutter-xl border border-light-outline-variant/50 shadow-sm">
          {/* Step 1: Personal Introduction */}
          {step === 1 && (
            <section className="flex flex-col gap-gutter-lg">
              <div className="flex flex-col gap-gutter-xs">
                <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface text-balance">
                  Let&apos;s Get to Know You!
                </h1>
                <p className="font-body text-body-lg text-light-on-surface-variant text-pretty">
                  Your AI teacher will personalize lessons around your name and comfort level.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-gutter-lg max-w-lg">
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-lg text-light-on-surface">
                    What should I call you?
                  </span>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Enter your name"
                    className="w-full px-gutter-md py-3 rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface placeholder:text-light-on-surface-variant/70 font-body text-body-lg focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 outline-none"
                  />
                </label>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-lg text-light-on-surface">
                    How old are you? (Optional)
                  </span>
                  <input
                    type="number"
                    min="3"
                    max="99"
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    placeholder="Enter your age"
                    className="w-full px-gutter-md py-3 rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface placeholder:text-light-on-surface-variant/70 font-body text-body-lg focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 outline-none"
                  />
                </label>
              </div>

              <div className="flex items-center justify-between pt-gutter-md border-t border-light-outline-variant/40">
                <Link
                  to="/"
                  className="inline-flex items-center gap-gutter-xs px-gutter-md py-2.5 rounded-full text-light-on-surface-variant hover:bg-light-surface-container font-label text-label-lg"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    arrow_back
                  </span>
                  <span>Back</span>
                </Link>
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="inline-flex items-center justify-center gap-gutter-sm px-gutter-xl py-3 rounded-full bg-light-primary text-light-on-primary shadow-sm hover:bg-light-primary-container transition-colors duration-state-change"
                >
                  <span className="font-label text-label-lg">Continue</span>
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    arrow_forward
                  </span>
                </button>
              </div>
            </section>
          )}

          {/* Step 2: Select Your Learning Category */}
          {step === 2 && (
            <section className="flex flex-col gap-gutter-lg">
              <div className="flex flex-col gap-gutter-xs">
                <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface text-balance">
                  Who is Learning English Today?
                </h1>
                <p className="font-body text-body-lg text-light-on-surface-variant text-pretty">
                  Choose the category that best describes you so we can tailor your topics.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md">
                {CATEGORIES.map((cat) => {
                  const isSelected = selectedCategory === cat.label;
                  return (
                    <button
                      key={cat.label}
                      type="button"
                      onClick={() => setSelectedCategory(cat.label)}
                      className={`text-left p-gutter-md rounded-lg transition-colors flex flex-col gap-gutter-sm ${
                        isSelected
                          ? 'border-2 border-light-primary bg-primary-soft/40'
                          : 'border border-light-outline-variant bg-light-surface-container-lowest hover:border-light-primary hover:bg-primary-soft/30'
                      }`}
                    >
                      <span className={`material-symbols-outlined text-[28px] ${cat.iconColor}`}>
                        {cat.icon}
                      </span>
                      <span
                        className={`font-title text-title-md ${
                          isSelected ? 'text-light-primary' : 'text-light-on-surface'
                        }`}
                      >
                        {cat.label}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between pt-gutter-md border-t border-light-outline-variant/40">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="inline-flex items-center gap-gutter-xs px-gutter-md py-2.5 rounded-full text-light-on-surface-variant hover:bg-light-surface-container font-label text-label-lg"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    arrow_back
                  </span>
                  <span>Back</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="inline-flex items-center gap-gutter-sm px-gutter-xl py-3 rounded-full bg-light-primary text-light-on-primary shadow-sm hover:bg-light-primary-container font-label text-label-lg"
                >
                  <span>Continue</span>
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    arrow_forward
                  </span>
                </button>
              </div>
            </section>
          )}

          {/* Step 3: Select Your English Level */}
          {step === 3 && (
            <section className="flex flex-col gap-gutter-lg">
              <div className="flex flex-col gap-gutter-xs">
                <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface text-balance">
                  How Much English Do You Know?
                </h1>
                <p className="font-body text-body-lg text-light-on-surface-variant text-pretty">
                  Be completely honest — there is no judgment here.
                </p>
              </div>

              <div className="flex flex-col gap-gutter-sm">
                {LEVELS.map((lvl) => {
                  const isSelected = selectedLevel === lvl.title;
                  return (
                    <button
                      key={lvl.title}
                      type="button"
                      onClick={() => setSelectedLevel(lvl.title)}
                      className={`text-left p-gutter-md rounded-lg transition-colors flex flex-col gap-gutter-xs ${
                        isSelected
                          ? 'border-2 border-light-primary bg-primary-soft/40'
                          : 'border border-light-outline-variant bg-light-surface-container-lowest hover:border-light-primary hover:bg-primary-soft/30'
                      }`}
                    >
                      <span
                        className={`font-title text-title-md ${
                          isSelected ? 'text-light-primary' : 'text-light-on-surface'
                        }`}
                      >
                        {lvl.title}
                      </span>
                      <span className="font-body text-body-md text-light-on-surface-variant">
                        {lvl.quote}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between pt-gutter-md border-t border-light-outline-variant/40">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="inline-flex items-center gap-gutter-xs px-gutter-md py-2.5 rounded-full text-light-on-surface-variant hover:bg-light-surface-container font-label text-label-lg"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    arrow_back
                  </span>
                  <span>Back</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStep(4)}
                  className="inline-flex items-center gap-gutter-sm px-gutter-xl py-3 rounded-full bg-light-primary text-light-on-primary shadow-sm hover:bg-light-primary-container font-label text-label-lg"
                >
                  <span>Continue</span>
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    arrow_forward
                  </span>
                </button>
              </div>
            </section>
          )}

          {/* Step 4: Choose Language Preference */}
          {step === 4 && (
            <section className="flex flex-col gap-gutter-lg">
              <div className="flex flex-col gap-gutter-xs">
                <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface text-balance">
                  Which Language Do You Prefer?
                </h1>
                <p className="font-body text-body-lg text-light-on-surface-variant text-pretty">
                  Your AI teacher will explain concepts in this language. You can change your language preference anytime in Settings.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
                {LANG_PREFS.map((pref) => {
                  const isSelected = selectedLangPref === pref.title;
                  return (
                    <button
                      key={pref.title}
                      type="button"
                      onClick={() => setSelectedLangPref(pref.title)}
                      className={`text-left p-gutter-lg rounded-lg transition-colors flex flex-col gap-gutter-xs ${
                        isSelected
                          ? 'border-2 border-light-primary bg-primary-soft/40'
                          : 'border border-light-outline-variant bg-light-surface-container-lowest hover:border-light-primary hover:bg-primary-soft/30'
                      }`}
                    >
                      <span
                        className={`font-title text-title-lg ${
                          isSelected ? 'text-light-primary' : 'text-light-on-surface'
                        }`}
                      >
                        {pref.title}
                      </span>
                      <span className="font-body text-body-md text-light-on-surface-variant">
                        {pref.desc}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between pt-gutter-md border-t border-light-outline-variant/40">
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="inline-flex items-center gap-gutter-xs px-gutter-md py-2.5 rounded-full text-light-on-surface-variant hover:bg-light-surface-container font-label text-label-lg"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    arrow_back
                  </span>
                  <span>Back</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStep(5)}
                  className="inline-flex items-center gap-gutter-sm px-gutter-xl py-3 rounded-full bg-light-primary text-light-on-primary shadow-sm hover:bg-light-primary-container font-label text-label-lg"
                >
                  <span>Continue</span>
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    arrow_forward
                  </span>
                </button>
              </div>
            </section>
          )}

          {/* Step 5: Learning Goals */}
          {step === 5 && (
            <section className="flex flex-col gap-gutter-lg">
              <div className="flex flex-col gap-gutter-xs">
                <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface text-balance">
                  What Do You Want to Improve?
                </h1>
                <p className="font-body text-body-lg text-light-on-surface-variant text-pretty">
                  Select as many goals as you like.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-sm">
                {GOALS.map((goal) => {
                  const isSelected = selectedGoals.includes(goal);
                  return (
                    <button
                      key={goal}
                      type="button"
                      onClick={() => toggleGoal(goal)}
                      className={`text-left p-gutter-md rounded-lg flex items-center gap-gutter-sm ${
                        isSelected
                          ? 'border-2 border-light-primary bg-primary-soft/40'
                          : 'border border-light-outline-variant bg-light-surface-container-lowest hover:border-light-primary'
                      }`}
                    >
                      <span
                        className={`material-symbols-outlined text-[20px] ${
                          isSelected
                            ? 'text-light-primary icon-filled'
                            : 'text-light-on-surface-variant'
                        }`}
                      >
                        {isSelected ? 'check_circle' : 'radio_button_unchecked'}
                      </span>
                      <span
                        className={`font-label text-label-lg ${
                          isSelected ? 'text-light-primary' : 'text-light-on-surface'
                        }`}
                      >
                        {goal}
                      </span>
                    </button>
                  );
                })}
              </div>

              {apiError && (
                <div
                  role="alert"
                  className="p-3.5 rounded-md bg-light-error-container border border-light-error/30 text-light-on-error-container text-body-md"
                >
                  {apiError}
                </div>
              )}

              <div className="flex items-center justify-between pt-gutter-md border-t border-light-outline-variant/40">
                <button
                  type="button"
                  onClick={() => setStep(4)}
                  className="inline-flex items-center gap-gutter-xs px-gutter-md py-2.5 rounded-full text-light-on-surface-variant hover:bg-light-surface-container font-label text-label-lg"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    arrow_back
                  </span>
                  <span>Back</span>
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleFinishOnboarding}
                  className="inline-flex items-center gap-gutter-sm px-gutter-xl py-3 rounded-full bg-light-primary text-light-on-primary shadow-sm hover:bg-light-primary-container disabled:opacity-60 font-label text-label-lg"
                >
                  <span>
                    {saving
                      ? 'Saving Profile...'
                      : editingProfile
                      ? 'Save Profile Changes'
                      : 'Create My Learning Profile'}
                  </span>
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    check
                  </span>
                </button>
              </div>
            </section>
          )}

          {/* Step 6: Success Screen */}
          {step === 6 && (
            <section className="flex flex-col items-center text-center gap-gutter-lg py-gutter-lg">
              <img
                src={ASSETS.onboardingHero}
                alt="Your Personal AI English Teacher"
                className="w-28 h-28 rounded-full object-cover border-2 border-light-primary shadow-sm"
              />
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-success-container text-on-success-container">
                <span className="material-symbols-outlined text-[16px] icon-filled" aria-hidden="true">
                  check_circle
                </span>
                <span className="font-label text-label-sm">
                  {editingProfile ? 'Profile Updated' : 'Profile Created'}
                </span>
              </span>
              <div className="flex flex-col gap-gutter-xs max-w-md">
                <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface text-balance">
                  Your Personal English Teacher is Ready!
                </h1>
                <p className="font-body text-body-lg text-light-on-surface-variant text-pretty">
                  We have prepared your bilingual Hindi + English learning path. Let&apos;s take your first step together.
                </p>
              </div>
              <Link
                to={editingProfile ? '/profiles' : '/choose-language'}
                className="inline-flex items-center justify-center gap-gutter-sm px-gutter-xl py-3.5 rounded-full bg-light-primary text-light-on-primary shadow-sm hover:bg-light-primary-container transition-colors duration-state-change"
              >
                <span className="font-label text-label-lg">Start Learning</span>
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  arrow_forward
                </span>
              </Link>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}

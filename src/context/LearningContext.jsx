import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { ASSETS } from '../data/assets';
import { useAuth } from './AuthContext';
import { LANGUAGES, useLanguage } from './LanguageContext';
import {
  activateProfile as apiActivateProfile,
  createProfile as apiCreateProfile,
  deleteProfile as apiDeleteProfile,
  listProfiles as apiListProfiles,
  updateProfile as apiUpdateProfile,
} from '../services/profileService';
import {
  getLearnerProgress as apiGetLearnerProgress,
  recordDailyActivity as apiRecordDailyActivity,
  saveLessonCompletion as apiSaveLessonCompletion,
  saveQuizResult as apiSaveQuizResult,
} from '../services/progressService';

const LEGACY_STORAGE_KEY = 'speakmate_learning_state_v1';
const USER_PREFS_PREFIX = 'speakmate_user_prefs_v1_';

const DEFAULT_PREFS = {
  goalsDone: [true, false, false],
  savedWords: [],
  skillProgress: {
    Vocabulary: 40,
    Grammar: 40,
    Speaking: 40,
    Writing: 40,
  },
};

function getAvatarForProfile(profile, index = 0) {
  const category = (profile?.category || '').toLowerCase();
  if (
    category.includes('nursery') ||
    category.includes('class 1') ||
    (typeof profile?.age === 'number' && profile.age <= 12)
  ) {
    return { avatar: ASSETS.ananyaAvatar, fallbackAvatar: ASSETS.aaravAvatar, isKid: true };
  }
  if (category.includes('working') || index % 3 === 2) {
    return { avatar: ASSETS.priyaAvatarUrl, fallbackAvatar: ASSETS.ananyaAvatar, isKid: false };
  }
  return { avatar: ASSETS.aaravAvatar, fallbackAvatar: ASSETS.ananyaAvatar, isKid: false };
}

function decorateProfile(profile, index = 0) {
  const visual = getAvatarForProfile(profile, index);
  const goalsArr = Array.isArray(profile.goals) ? profile.goals : [];
  const kidSafe = Boolean(profile.kid_safe_mode);
  let badge = null;
  let badgeClass = '';
  if (profile.is_active) {
    badge = 'Active';
    badgeClass = 'bg-success-container text-on-success-container';
  } else if (kidSafe) {
    badge = 'Kid Safe';
    badgeClass = 'bg-secondary-soft text-light-secondary';
  }

  return {
    ...profile,
    kid_safe_mode: kidSafe,
    avatar: visual.avatar,
    fallbackAvatar: visual.fallbackAvatar,
    badge,
    badgeClass,
    language: profile.preferred_explanation_language || profile.target_language || 'English',
    goalsText: goalsArr.length > 0 ? goalsArr.join(', ') : 'General Fluency',
    progressText: `${profile.streak_days || 0} day streak · ${profile.target_language || 'English'}`,
  };
}

function loadUserPrefs(userId) {
  if (!userId) return DEFAULT_PREFS;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(`${USER_PREFS_PREFIX}${userId}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          ...DEFAULT_PREFS,
          ...parsed,
          skillProgress: {
            ...DEFAULT_PREFS.skillProgress,
            ...(parsed.skillProgress || {}),
          },
        };
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return DEFAULT_PREFS;
}

function getTodayIsoDate() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const LearningContext = createContext(null);

export function LearningProvider({ children }) {
  const { user, isAuthenticated, isEmailVerified } = useAuth();
  const { language: activeLanguage } = useLanguage();
  const userId = user?.id ?? null;

  const [profiles, setProfiles] = useState([]);
  const [profilesLoading, setProfilesLoading] = useState(false);
  const [profilesError, setProfilesError] = useState('');

  const [progressSummary, setProgressSummary] = useState(null);
  const [progressLoading, setProgressLoading] = useState(false);
  const [progressError, setProgressError] = useState('');

  const [userPrefs, setUserPrefs] = useState(() => loadUserPrefs(userId));

  // Remove old unscoped global storage key from Phase 2 to prevent cross-account data sharing
  useEffect(() => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(LEGACY_STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  // Persist user-scoped UI preferences only for the active authenticated user
  useEffect(() => {
    if (!userId) return;
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(
          `${USER_PREFS_PREFIX}${userId}`,
          JSON.stringify(userPrefs)
        );
      }
    } catch {
      // Ignore storage errors
    }
  }, [userId, userPrefs]);

  const fetchProgress = useCallback(async (profileId) => {
    if (!profileId) {
      setProgressSummary(null);
      return null;
    }
    setProgressLoading(true);
    setProgressError('');
    try {
      const summary = await apiGetLearnerProgress(profileId, getTodayIsoDate());
      setProgressSummary(summary);
      return summary;
    } catch (err) {
      setProgressError(err.message || 'Failed to load learning progress.');
      return null;
    } finally {
      setProgressLoading(false);
    }
  }, []);

  const fetchProfiles = useCallback(async () => {
    if (!userId || !isEmailVerified) {
      setProfiles([]);
      setProgressSummary(null);
      return [];
    }
    setProfilesLoading(true);
    setProfilesError('');
    try {
      const rows = await apiListProfiles();
      const decorated = Array.isArray(rows)
        ? rows.map((p, idx) => decorateProfile(p, idx))
        : [];
      setProfiles(decorated);
      return decorated;
    } catch (err) {
      setProfilesError(err.message || 'Failed to load learner profiles.');
      return [];
    } finally {
      setProfilesLoading(false);
    }
  }, [userId, isEmailVerified]);

  // Reset and load profiles when verified authenticated user changes (prevents cross-account leaks)
  useEffect(() => {
    if (!isAuthenticated || !isEmailVerified || !userId) {
      setProfiles([]);
      setProgressSummary(null);
      setProfilesError('');
      setProgressError('');
      setUserPrefs(DEFAULT_PREFS);
      return;
    }

    setProfiles([]);
    setProgressSummary(null);
    setUserPrefs(loadUserPrefs(userId));
    fetchProfiles();
  }, [isAuthenticated, isEmailVerified, userId, fetchProfiles]);

  const activeBackendProfile = useMemo(
    () => profiles.find((p) => p.is_active) || profiles[0] || null,
    [profiles]
  );

  const activeProfileId = activeBackendProfile?.id ?? null;

  // Fetch active learner's progress whenever activeProfileId changes
  useEffect(() => {
    if (!isAuthenticated || !isEmailVerified || !activeProfileId) {
      setProgressSummary(null);
      return;
    }
    fetchProgress(activeProfileId);
  }, [isAuthenticated, isEmailVerified, activeProfileId, fetchProgress]);

  const activeProfile = useMemo(() => {
    if (activeBackendProfile) return activeBackendProfile;
    return {
      id: null,
      name: user?.full_name || 'Learner',
      category: 'Create a Profile',
      avatar: ASSETS.aaravAvatar,
      fallbackAvatar: ASSETS.ananyaAvatar,
      level: 'Beginner',
      language: 'English',
      target_language: 'English',
      preferred_explanation_language: 'Both Hindi + English',
      goals: [],
      goalsText: 'Set your learning goals',
      kid_safe_mode: false,
      streak_days: 0,
      is_active: false,
    };
  }, [activeBackendProfile, user?.full_name]);

  const switchActiveProfile = useCallback(
    async (profileId) => {
      setProfilesError('');
      const response = await apiActivateProfile(profileId);
      await fetchProfiles();
      await fetchProgress(profileId);
      return response.active_profile;
    },
    [fetchProfiles, fetchProgress]
  );

  const createLearnerProfile = useCallback(
    async (payload) => {
      setProfilesError('');
      const created = await apiCreateProfile(payload);
      await fetchProfiles();
      await fetchProgress(created.id);
      return created;
    },
    [fetchProfiles, fetchProgress]
  );

  const updateLearnerProfile = useCallback(
    async (profileId, payload) => {
      setProfilesError('');
      const updated = await apiUpdateProfile(profileId, payload);
      await fetchProfiles();
      return updated;
    },
    [fetchProfiles]
  );

  const deleteLearnerProfile = useCallback(
    async (profileId) => {
      setProfilesError('');
      const res = await apiDeleteProfile(profileId);
      await fetchProfiles();
      return res;
    },
    [fetchProfiles]
  );

  const foundationCompletedIds = useMemo(() => {
    if (!progressSummary?.lessons) return [];
    const targetLang = activeLanguage.toLowerCase();
    return progressSummary.lessons
      .filter(
        (l) =>
          (l.language || 'English').toLowerCase() === targetLang &&
          l.module_key === 'learn-from-zero' &&
          l.completed
      )
      .map((l) => l.lesson_key);
  }, [progressSummary, activeLanguage]);

  const grammarTopicProgress = useMemo(() => {
    const map = {};
    const targetLang = activeLanguage.toLowerCase();
    if (progressSummary?.lessons) {
      for (const lesson of progressSummary.lessons) {
        if (
          (lesson.language || 'English').toLowerCase() === targetLang &&
          lesson.module_key === 'grammar'
        ) {
          map[lesson.lesson_title] = lesson.progress_percent;
        }
      }
    }
    return map;
  }, [progressSummary, activeLanguage]);

  const languageProgressMap = useMemo(() => {
    const lessons = progressSummary?.lessons || [];
    const quizzes = progressSummary?.recent_quizzes || [];
    const totalCurriculumModules = 18; // 9 foundation lessons + 9 grammar topics per language

    const result = {};
    for (const langObj of LANGUAGES) {
      const langName = langObj.name;
      const langLower = langName.toLowerCase();

      const langLessons = lessons.filter(
        (l) => (l.language || 'English').toLowerCase() === langLower
      );
      const completedCount = langLessons.filter((l) => l.completed).length;
      const inProgressWeight = langLessons.reduce(
        (sum, l) => sum + (Number(l.progress_percent) || 0) / 100,
        0
      );
      const langQuizzes = quizzes.filter(
        (q) => (q.language || 'English').toLowerCase() === langLower
      );
      const quizAccAvg =
        langQuizzes.length > 0
          ? langQuizzes.reduce((acc, q) => acc + (Number(q.accuracy_percent) || 0), 0) /
            langQuizzes.length
          : 0;
      const minutesPracticed = langLessons.reduce(
        (sum, l) => sum + (Number(l.minutes_spent) || 0),
        0
      );

      let pct = Math.min(
        100,
        Math.round((inProgressWeight / totalCurriculumModules) * 100)
      );
      if (pct === 0 && langQuizzes.length > 0) {
        pct = Math.min(20, langQuizzes.length * 5);
      }

      result[langName] = {
        lessonsCompleted: completedCount,
        totalLessonsStarted: langLessons.length,
        quizzesTaken: langQuizzes.length,
        averageQuizAccuracy: quizAccAvg,
        minutesPracticed,
        progressPct: pct,
        recentLessons: langLessons.slice(0, 3),
        recentQuizzes: langQuizzes.slice(0, 3),
      };
    }
    return result;
  }, [progressSummary]);

  const activeLanguageProgress = useMemo(
    () =>
      languageProgressMap[activeLanguage] || {
        lessonsCompleted: 0,
        totalLessonsStarted: 0,
        quizzesTaken: 0,
        averageQuizAccuracy: 0,
        minutesPracticed: 0,
        progressPct: 0,
        recentLessons: [],
        recentQuizzes: [],
      },
    [languageProgressMap, activeLanguage]
  );

  const todayActivity = useMemo(() => {
    const today = getTodayIsoDate();
    if (!progressSummary?.daily_activities) return null;
    return (
      progressSummary.daily_activities.find((a) => a.activity_date === today) || null
    );
  }, [progressSummary]);

  const dailyMinutes = todayActivity?.minutes_practiced ?? 0;
  const vocabGoalCount = Math.min(10, todayActivity?.words_learned ?? 0);

  const completeFoundationLesson = useCallback(
    async (lessonId, { language = 'English', title = lessonId, minutesSpent = 2 } = {}) => {
      if (!activeProfileId) return null;
      const saved = await apiSaveLessonCompletion({
        learner_profile_id: activeProfileId,
        language,
        module_key: 'learn-from-zero',
        lesson_key: lessonId,
        lesson_title: title,
        progress_percent: 100,
        completed: true,
        minutes_spent: minutesSpent,
        client_date: getTodayIsoDate(),
      });
      await Promise.all([fetchProgress(activeProfileId), fetchProfiles()]);
      return saved;
    },
    [activeProfileId, fetchProgress, fetchProfiles]
  );

  const recordGrammarTopicQuiz = useCallback(
    async ({ topicTitle, language = 'English', isCorrect, currentPercent = 0 }) => {
      if (!activeProfileId) return null;
      const today = getTodayIsoDate();
      const quiz = await apiSaveQuizResult({
        learner_profile_id: activeProfileId,
        language,
        quiz_type: 'grammar-quiz',
        topic: topicTitle,
        score: isCorrect ? 1 : 0,
        total_questions: 1,
        client_date: today,
      });

      if (isCorrect) {
        const nextPercent = Math.min(100, (currentPercent || 0) + 25);
        const lessonKey = `grammar-${topicTitle
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/(^-|-$)/g, '')}`;
        await apiSaveLessonCompletion({
          learner_profile_id: activeProfileId,
          language,
          module_key: 'grammar',
          lesson_key: lessonKey,
          lesson_title: topicTitle,
          progress_percent: nextPercent,
          completed: nextPercent >= 100,
          minutes_spent: 2,
          client_date: today,
        });
        setUserPrefs((prev) => ({
          ...prev,
          skillProgress: {
            ...prev.skillProgress,
            Grammar: Math.min(100, prev.skillProgress.Grammar + 5),
          },
        }));
      }

      await Promise.all([fetchProgress(activeProfileId), fetchProfiles()]);
      return quiz;
    },
    [activeProfileId, fetchProgress, fetchProfiles]
  );

  const recordQuizCompletion = useCallback(
    async ({ quizType, topic, language = 'English', score, totalQuestions }) => {
      if (!activeProfileId) return null;
      const quiz = await apiSaveQuizResult({
        learner_profile_id: activeProfileId,
        language,
        quiz_type: quizType,
        topic,
        score,
        total_questions: totalQuestions,
        client_date: getTodayIsoDate(),
      });
      await Promise.all([fetchProgress(activeProfileId), fetchProfiles()]);
      return quiz;
    },
    [activeProfileId, fetchProgress, fetchProfiles]
  );

  const incrementVocabGoal = useCallback(async () => {
    if (!activeProfileId) return null;
    const res = await apiRecordDailyActivity({
      learner_profile_id: activeProfileId,
      activity_date: getTodayIsoDate(),
      minutes_practiced: 1,
      lessons_completed: 0,
      words_learned: 1,
      quizzes_taken: 0,
    });
    setUserPrefs((prev) => ({
      ...prev,
      skillProgress: {
        ...prev.skillProgress,
        Vocabulary: Math.min(100, prev.skillProgress.Vocabulary + 3),
      },
    }));
    await Promise.all([fetchProgress(activeProfileId), fetchProfiles()]);
    return res;
  }, [activeProfileId, fetchProgress, fetchProfiles]);

  const recordPracticeCompletion = useCallback(
    async (skillName, minutes = 2) => {
      setUserPrefs((prev) => ({
        ...prev,
        skillProgress: {
          ...prev.skillProgress,
          [skillName]: Math.min(100, (prev.skillProgress[skillName] || 40) + 4),
        },
      }));
      if (!activeProfileId) return null;
      const res = await apiRecordDailyActivity({
        learner_profile_id: activeProfileId,
        activity_date: getTodayIsoDate(),
        minutes_practiced: minutes,
        lessons_completed: 0,
        words_learned: 0,
        quizzes_taken: 0,
      });
      await Promise.all([fetchProgress(activeProfileId), fetchProfiles()]);
      return res;
    },
    [activeProfileId, fetchProgress, fetchProfiles]
  );

  const toggleGoal = useCallback((idx) => {
    setUserPrefs((prev) => ({
      ...prev,
      goalsDone: prev.goalsDone.map((v, i) => (i === idx ? !v : v)),
    }));
  }, []);

  const toggleSavedWord = useCallback((word) => {
    setUserPrefs((prev) => {
      const exists = prev.savedWords.includes(word);
      const nextWords = exists
        ? prev.savedWords.filter((w) => w !== word)
        : [...prev.savedWords, word];
      return { ...prev, savedWords: nextWords };
    });
  }, []);

  const hasProfiles = profiles.length > 0;

  const refreshProgress = useCallback(
    () => fetchProgress(activeProfileId),
    [fetchProgress, activeProfileId]
  );

  const contextValue = useMemo(
    () => ({
      profiles,
      hasProfiles,
      profilesLoading,
      profilesError,
      activeProfile,
      activeProfileId,
      progressSummary,
      progressLoading,
      progressError,
      foundationCompletedIds,
      grammarTopicProgress,
      languageProgressMap,
      activeLanguageProgress,
      dailyMinutes,
      vocabGoalCount,
      goalsDone: userPrefs.goalsDone,
      savedWords: userPrefs.savedWords,
      skillProgress: userPrefs.skillProgress,
      refreshProfiles: fetchProfiles,
      refreshProgress,
      switchActiveProfile,
      createLearnerProfile,
      updateLearnerProfile,
      deleteLearnerProfile,
      completeFoundationLesson,
      recordGrammarTopicQuiz,
      recordQuizCompletion,
      incrementVocabGoal,
      recordPracticeCompletion,
      toggleGoal,
      toggleSavedWord,
    }),
    [
      profiles,
      hasProfiles,
      profilesLoading,
      profilesError,
      activeProfile,
      activeProfileId,
      progressSummary,
      progressLoading,
      progressError,
      foundationCompletedIds,
      grammarTopicProgress,
      languageProgressMap,
      activeLanguageProgress,
      dailyMinutes,
      vocabGoalCount,
      userPrefs.goalsDone,
      userPrefs.savedWords,
      userPrefs.skillProgress,
      fetchProfiles,
      refreshProgress,
      switchActiveProfile,
      createLearnerProfile,
      updateLearnerProfile,
      deleteLearnerProfile,
      completeFoundationLesson,
      recordGrammarTopicQuiz,
      recordQuizCompletion,
      incrementVocabGoal,
      recordPracticeCompletion,
      toggleGoal,
      toggleSavedWord,
    ]
  );

  return (
    <LearningContext.Provider value={contextValue}>
      {children}
    </LearningContext.Provider>
  );
}

export function useLearning() {
  const ctx = useContext(LearningContext);
  if (!ctx) {
    throw new Error('useLearning must be used within a LearningProvider');
  }
  return ctx;
}

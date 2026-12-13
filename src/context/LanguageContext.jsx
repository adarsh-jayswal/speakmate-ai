import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

export const LANGUAGES = [
  { name: 'English', flag: '🇬🇧', short: 'EN' },
  { name: 'Japanese', flag: '🇯🇵', short: 'JA' },
  { name: 'French', flag: '🇫🇷', short: 'FR' },
  { name: 'German', flag: '🇩🇪', short: 'DE' },
];

const STORAGE_KEY = 'speakmate_language';
const LanguageContext = createContext(null);

function getInitialLanguage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved && LANGUAGES.some((l) => l.name === saved)) {
        return saved;
      }
    }
  } catch {
    // Ignore storage errors in restricted environments
  }
  return 'English';
}

export function LanguageProvider({ children }) {
  const [language, setLanguage] = useState(getInitialLanguage);

  useEffect(() => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(STORAGE_KEY, language);
      }
    } catch {
      // Ignore storage errors
    }
  }, [language]);

  const currentLangObj =
    LANGUAGES.find((l) => l.name === language) || LANGUAGES[0];

  const switchLanguage = useCallback((langName) => {
    const found = LANGUAGES.find((l) => l.name === langName);
    if (found) {
      setLanguage(found.name);
    }
  }, []);

  const contextValue = useMemo(
    () => ({
      language: currentLangObj.name,
      flag: currentLangObj.flag,
      short: currentLangObj.short,
      languages: LANGUAGES,
      switchLanguage,
    }),
    [currentLangObj, switchLanguage]
  );

  return (
    <LanguageContext.Provider value={contextValue}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return ctx;
}

import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  getSavedLanguage,
  LanguageOption,
  SUPPORTED_LANGUAGES,
  SupportedLanguage,
  t as translateHelper,
} from './i18n';

interface LanguageContextValue {
  lang: SupportedLanguage;
  setLang: (lang: SupportedLanguage) => void;
  t: (key: string, params?: Record<string, string | number>) => string;
  languages: LanguageOption[];
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [lang, setLangState] = useState<SupportedLanguage>(() => getSavedLanguage());

  const setLang = (nextLang: SupportedLanguage) => {
    setLangState(nextLang);
    try {
      localStorage.setItem('skyhook_language', nextLang);
      document.documentElement.lang = nextLang;
    } catch {
      // Ignore storage errors
    }
  };

  useEffect(() => {
    try {
      document.documentElement.lang = lang;
    } catch {
      // Ignore
    }
  }, [lang]);

  const t = (key: string, params?: Record<string, string | number>) => {
    return translateHelper(lang, key, params);
  };

  return (
    <LanguageContext.Provider
      value={{
        lang,
        setLang,
        t,
        languages: SUPPORTED_LANGUAGES,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
};

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    return {
      lang: 'en',
      setLang: () => {},
      t: (key, params) => translateHelper('en', key, params),
      languages: SUPPORTED_LANGUAGES,
    };
  }
  return ctx;
}

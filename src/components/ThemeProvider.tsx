'use client'

import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';

type ThemeContextValue = {
  isLightMode: boolean;
  toggleTheme: () => void;
  setIsLightMode: React.Dispatch<React.SetStateAction<boolean>>;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [isLightMode, setIsLightMode] = useState(() => {
    if (typeof window === 'undefined') {
      return false;
    }

    return window.localStorage.getItem('voyager-theme') === 'light';
  });

  useEffect(() => {
    window.localStorage.setItem('voyager-theme', isLightMode ? 'light' : 'dark');
    document.documentElement.dataset.theme = isLightMode ? 'light' : 'dark';
  }, [isLightMode]);

  const value = useMemo(
    () => ({
      isLightMode,
      toggleTheme: () => setIsLightMode((prev) => !prev),
      setIsLightMode,
    }),
    [isLightMode]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return context;
}


"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";
import { clientConfig } from "@/lib/config";

const THEME_EVENT = "mustape-theme-change";
const FOLEY_EVENT = "mustape-foley-change";

function subscribeStorage(eventName: string, callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(eventName, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(eventName, callback);
  };
}

function getThemeSnapshot(): "light" | "dark" {
  try {
    const saved = window.localStorage.getItem(clientConfig.themeStorageKey);
    if (saved === "dark" || saved === "light") return saved;
    return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

function getFoleySnapshot(): boolean {
  try {
    return window.localStorage.getItem(clientConfig.foleyStorageKey) === "true";
  } catch {
    return false;
  }
}

export function useTheme() {
  const theme = useSyncExternalStore(
    (cb) => subscribeStorage(THEME_EVENT, cb),
    getThemeSnapshot,
    () => "light" as const
  );

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.body.dataset.theme = theme;
  }, [theme]);

  const setTheme = useCallback((next: "light" | "dark") => {
    document.documentElement.dataset.theme = next;
    document.body.dataset.theme = next;
    try {
      window.localStorage.setItem(clientConfig.themeStorageKey, next);
    } catch {
      // Ignore storage errors
    }
    window.dispatchEvent(new Event(THEME_EVENT));
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(theme === "light" ? "dark" : "light");
  }, [setTheme, theme]);

  return { theme, setTheme, toggleTheme };
}

export function useFoley() {
  const foleyEnabled = useSyncExternalStore(
    (cb) => subscribeStorage(FOLEY_EVENT, cb),
    getFoleySnapshot,
    () => false
  );

  const toggleFoley = useCallback(() => {
    const next = !getFoleySnapshot();
    try {
      window.localStorage.setItem(clientConfig.foleyStorageKey, String(next));
    } catch {
      // Ignore storage errors
    }
    window.dispatchEvent(new Event(FOLEY_EVENT));
  }, []);

  return { foleyEnabled, toggleFoley };
}

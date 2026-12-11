/**
 * Overall UI preferences of the ledger browser (the Settings dialog): theme
 * mode, and future viewer-level options. Stored in this browser only
 * (localStorage), never in the app configuration store; per-application
 * options stay in each app's own configuration.
 */
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import type { CactiColorMode } from "../../theme";

export type ThemePreference = "light" | "dark" | "system";

export interface UiPreferences {
  theme: ThemePreference;
}

export const UI_PREFERENCES_STORAGE_KEY = "cacti.ui.preferences";
export const DEFAULT_UI_PREFERENCES: UiPreferences = { theme: "system" };

/** Parses stored preferences; anything unexpected yields the defaults. */
export function parseUiPreferences(raw: string | null): UiPreferences {
  if (!raw) {
    return DEFAULT_UI_PREFERENCES;
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    const theme =
      parsed && typeof parsed === "object"
        ? (parsed as Record<string, unknown>).theme
        : undefined;
    return {
      theme:
        theme === "light" || theme === "dark" || theme === "system"
          ? theme
          : DEFAULT_UI_PREFERENCES.theme,
    };
  } catch {
    return DEFAULT_UI_PREFERENCES;
  }
}

const DARK_QUERY = "(prefers-color-scheme: dark)";

function systemPrefersDark(): boolean {
  try {
    return window.matchMedia(DARK_QUERY).matches;
  } catch {
    return false;
  }
}

export interface UiPreferencesContextValue extends UiPreferences {
  /** The theme actually applied (`system` resolved). */
  colorMode: CactiColorMode;
  setTheme: (theme: ThemePreference) => void;
  /** Back to the defaults (and drop the stored value). */
  reset: () => void;
}

const UiPreferencesContext = createContext<UiPreferencesContextValue | null>(
  null,
);

export function UiPreferencesProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [preferences, setPreferences] = useState<UiPreferences>(() => {
    try {
      return parseUiPreferences(
        localStorage.getItem(UI_PREFERENCES_STORAGE_KEY),
      );
    } catch {
      return DEFAULT_UI_PREFERENCES;
    }
  });
  const [systemDark, setSystemDark] = useState(systemPrefersDark);

  // Follow OS theme changes while the preference is "system".
  useEffect(() => {
    let media: MediaQueryList | undefined;
    try {
      media = window.matchMedia(DARK_QUERY);
    } catch {
      return undefined;
    }
    const onChange = (event: MediaQueryListEvent) =>
      setSystemDark(event.matches);
    media.addEventListener?.("change", onChange);
    return () => media?.removeEventListener?.("change", onChange);
  }, []);

  const colorMode: CactiColorMode =
    preferences.theme === "system"
      ? systemDark
        ? "dark"
        : "light"
      : preferences.theme;

  // Same hook the docs tokens use (`:root[data-theme="dark"]`).
  useEffect(() => {
    document.documentElement.dataset.theme = colorMode;
  }, [colorMode]);

  const save = useCallback((next: UiPreferences | null) => {
    setPreferences(next ?? DEFAULT_UI_PREFERENCES);
    try {
      if (next === null) {
        localStorage.removeItem(UI_PREFERENCES_STORAGE_KEY);
      } else {
        localStorage.setItem(UI_PREFERENCES_STORAGE_KEY, JSON.stringify(next));
      }
    } catch {
      // Storage blocked: the choice applies for this visit only.
    }
  }, []);

  const value = useMemo<UiPreferencesContextValue>(
    () => ({
      ...preferences,
      colorMode,
      setTheme: (theme) => save({ ...preferences, theme }),
      reset: () => save(null),
    }),
    [preferences, colorMode, save],
  );

  return (
    <UiPreferencesContext.Provider value={value}>
      {children}
    </UiPreferencesContext.Provider>
  );
}

const FALLBACK: UiPreferencesContextValue = {
  ...DEFAULT_UI_PREFERENCES,
  colorMode: "light",
  setTheme: () => undefined,
  reset: () => undefined,
};

/** UI preferences; outside the provider (isolated tests) the defaults. */
export function useUiPreferences(): UiPreferencesContextValue {
  return useContext(UiPreferencesContext) ?? FALLBACK;
}

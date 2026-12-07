import { ThemeOptions, alpha } from "@mui/material/styles";

/**
 * Hyperledger Cacti Design System: MUI theme mapping.
 *
 * Source of truth: docs/docs/stylesheets/cacti-tokens.css and
 * docs/docs/design-system.md (the same tokens the documentation site uses).
 * Only the semantic tokens differ between the light and the dark theme,
 * exactly like the docs (`:root[data-theme="dark"]` re-mapping).
 *
 * Contrast: white on green-700 (and green-700 text on white) is 4.01:1,
 * below WCAG AA for normal-size text. In the light theme, text-bearing
 * primary elements (links, text/outlined buttons, filled buttons and chips)
 * therefore use green-900 (8.86:1); green-700 stays the brand color for
 * non-text use (borders, icons, focus, the header bar).
 */

/** Raw ramps (cacti-tokens.css). Components use the semantic palette. */
export const CACTI_TOKENS = {
  green100: "#e6f2e7",
  green300: "#b9d96b",
  green500: "#7fbf8a",
  green700: "#4e8c5e",
  green900: "#2c5238",
  bloom300: "#f7c395",
  bloom500: "#ef9a4f",
  bloom700: "#c2762f",
  ink900: "#101314",
  ink700: "#1c2224",
  ink500: "#3b4548",
  ink300: "#8d9a9d",
  ink100: "#dfe5e3",
  paper: "#f7f9f6",
  danger: "#c04a3d",
  darkSurfaceMuted: "#232b2d",
  darkBorder: "#303a3c",
} as const;

const FONT_DISPLAY = '"Barlow", "Helvetica Neue", Arial, sans-serif';
const FONT_BODY = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
export const FONT_MONO =
  'ui-monospace, "SFMono-Regular", Menlo, Consolas, "Liberation Mono", monospace';

export type CactiColorMode = "light" | "dark";

declare module "@mui/material/styles" {
  interface Palette {
    /** Top navigation bar (`--header-*` tokens). */
    header: { background: string; foreground: string; active: string };
    /** Code blocks: the ink-900 canvas in both themes. */
    code: { background: string; foreground: string };
    /** Subtle fill (`--surface-muted`). */
    surfaceMuted: string;
  }
  interface PaletteOptions {
    header?: { background: string; foreground: string; active: string };
    code?: { background: string; foreground: string };
    surfaceMuted?: string;
  }
}

/** Theme options for the given color mode, built from the docs tokens. */
export function createCactiThemeOptions(mode: CactiColorMode): ThemeOptions {
  const t = CACTI_TOKENS;
  const dark = mode === "dark";
  /** Text-bearing primary color (see the contrast note above). */
  const primaryText = dark ? t.green500 : t.green900;

  return {
    palette: {
      mode,
      primary: dark
        ? {
            main: t.green500,
            light: t.green300,
            dark: t.green700,
            contrastText: t.ink900,
          }
        : {
            main: t.green700,
            light: t.green500,
            dark: t.green900,
            contrastText: "#ffffff",
          },
      // The bloom accent: at most one element per view, never a fill.
      secondary: {
        main: t.bloom500,
        light: t.bloom300,
        dark: t.bloom700,
        contrastText: t.ink900,
      },
      warning: {
        main: dark ? t.bloom500 : t.bloom700,
        light: t.bloom300,
        dark: "#9c571e",
        contrastText: dark ? t.ink900 : "#ffffff",
      },
      error: {
        // --danger on a dark surface is 3.29:1, so dark mode uses a tint.
        main: dark ? "#e57368" : t.danger,
        light: "#e57373",
        dark: "#9a2e23",
        contrastText: dark ? t.ink900 : "#ffffff",
      },
      success: dark
        ? {
            main: t.green500,
            light: t.green300,
            dark: t.green700,
            contrastText: t.ink900,
          }
        : {
            main: t.green700,
            light: t.green500,
            dark: t.green900,
            contrastText: "#ffffff",
          },
      info: dark
        ? {
            main: t.ink300,
            light: t.ink100,
            dark: t.ink500,
            contrastText: t.ink900,
          }
        : {
            main: t.ink500,
            light: t.ink300,
            dark: t.ink700,
            contrastText: "#ffffff",
          },
      background: dark
        ? { default: t.ink900, paper: t.ink700 }
        : { default: "#ffffff", paper: "#ffffff" },
      text: dark
        ? {
            primary: t.paper,
            secondary: t.ink300,
            disabled: alpha(t.paper, 0.5),
          }
        : { primary: t.ink900, secondary: t.ink500, disabled: t.ink300 },
      divider: dark ? t.darkBorder : t.ink100,
      surfaceMuted: dark ? t.darkSurfaceMuted : t.green100,
      header: dark
        ? { background: t.ink700, foreground: t.paper, active: t.green500 }
        : { background: t.green700, foreground: "#ffffff", active: "#ffffff" },
      code: { background: t.ink900, foreground: t.paper },
      action: dark
        ? { hover: alpha(t.paper, 0.06), selected: alpha(t.green500, 0.16) }
        : { hover: alpha(t.ink900, 0.04), selected: alpha(t.green700, 0.12) },
    },
    typography: {
      fontFamily: FONT_BODY,
      // Type scale from cacti-tokens.css (16px root).
      h1: { fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: "2.5rem" },
      h2: { fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: "1.875rem" },
      h3: { fontFamily: FONT_DISPLAY, fontWeight: 600, fontSize: "1.375rem" },
      h4: { fontFamily: FONT_DISPLAY, fontWeight: 600, fontSize: "1.75rem" },
      h5: { fontFamily: FONT_DISPLAY, fontWeight: 600, fontSize: "1.375rem" },
      h6: { fontFamily: FONT_DISPLAY, fontWeight: 600, fontSize: "1.125rem" },
      body1: { fontSize: "1rem" },
      body2: { fontSize: "0.875rem" },
      caption: { fontSize: "0.75rem" },
      button: { textTransform: "none", fontWeight: 600 },
    },
    shape: { borderRadius: 8 }, // --radius-md
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          // Visible focus on every interactive element: 2px --focus-ring
          // outline with a 2px offset.
          ":focus-visible": {
            outline: `2px solid ${t.green500}`,
            outlineOffset: 2,
          },
          "code, pre, kbd, samp": { fontFamily: FONT_MONO },
        },
      },
      MuiButtonBase: {
        styleOverrides: {
          root: {
            "&.Mui-focusVisible": {
              outline: `2px solid ${t.green500}`,
              outlineOffset: 2,
            },
          },
        },
      },
      MuiButton: {
        styleOverrides: {
          root: {
            borderRadius: 8,
            boxShadow: "none",
            "&:hover": { boxShadow: "none" },
          },
          containedPrimary: dark
            ? {}
            : {
                backgroundColor: t.green900,
                "&:hover": { backgroundColor: "#203d29" },
              },
          textPrimary: { color: primaryText },
          outlinedPrimary: {
            color: primaryText,
            borderColor: dark ? alpha(t.green500, 0.5) : t.green700,
          },
        },
      },
      MuiLink: {
        styleOverrides: { root: { color: primaryText } },
      },
      MuiChip: {
        styleOverrides: {
          // Light mode: AA-safe steps for chip text (green-700 and
          // bloom-700 with white are 4.01:1 and 3.54:1).
          root: {
            borderRadius: 999, // --radius-pill
            ...(dark
              ? {}
              : {
                  "&.MuiChip-filled.MuiChip-colorSuccess": {
                    backgroundColor: t.green900,
                  },
                  "&.MuiChip-filled.MuiChip-colorWarning": {
                    backgroundColor: "#9c571e",
                  },
                  "&.MuiChip-outlined.MuiChip-colorSuccess": {
                    color: t.green900,
                  },
                  "&.MuiChip-outlined.MuiChip-colorWarning": {
                    color: "#9c571e",
                  },
                }),
          },
          filledPrimary: dark ? {} : { backgroundColor: t.green900 },
          outlinedPrimary: { color: primaryText },
        },
      },
      MuiCard: {
        styleOverrides: {
          root: {
            borderRadius: 16, // --radius-lg
            border: `1px solid ${dark ? t.darkBorder : t.ink100}`,
            boxShadow: "0 1px 2px rgba(16, 19, 20, 0.08)", // --shadow-sm
          },
        },
      },
      MuiPaper: {
        styleOverrides: {
          root: { backgroundImage: "none" },
          elevation1: { boxShadow: "0 1px 2px rgba(16, 19, 20, 0.08)" },
        },
      },
      MuiDialog: {
        styleOverrides: {
          paper: {
            borderRadius: 16,
            boxShadow: "0 16px 40px rgba(16, 19, 20, 0.16)", // --shadow-lg
          },
        },
      },
      MuiAlert: {
        styleOverrides: {
          // Admonition style: 4px status border on the left.
          root: {
            borderRadius: 8,
            borderLeftWidth: 4,
            borderLeftStyle: "solid",
          },
          standardSuccess: { borderLeftColor: dark ? t.green500 : t.green700 },
          standardInfo: { borderLeftColor: dark ? t.ink300 : t.ink500 },
          standardWarning: { borderLeftColor: t.bloom700 },
          standardError: { borderLeftColor: dark ? "#e57368" : t.danger },
          outlinedSuccess: { borderLeftColor: dark ? t.green500 : t.green700 },
          outlinedInfo: { borderLeftColor: dark ? t.ink300 : t.ink500 },
          outlinedWarning: { borderLeftColor: t.bloom700 },
          outlinedError: { borderLeftColor: dark ? "#e57368" : t.danger },
        },
      },
      MuiTooltip: {
        styleOverrides: {
          tooltip: { backgroundColor: t.ink700, color: t.paper },
        },
      },
    },
  };
}

/** Light theme options (kept for existing imports). */
export const themeOptions: ThemeOptions = createCactiThemeOptions("light");

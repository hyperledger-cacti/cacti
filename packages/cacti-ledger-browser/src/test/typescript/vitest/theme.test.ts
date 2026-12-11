/**
 * The MUI theme follows the Cacti design system tokens
 * (docs/docs/stylesheets/cacti-tokens.css) in light and dark mode, and keeps
 * text-bearing primary elements at WCAG AA contrast.
 */
import { describe, expect, it } from "vitest";
import { createTheme } from "@mui/material/styles";

import {
  CACTI_TOKENS,
  createCactiThemeOptions,
} from "../../../main/typescript/theme";

function luminance(hex: string): number {
  const channels = [1, 3, 5].map(
    (i) => parseInt(hex.slice(i, i + 2), 16) / 255,
  );
  const [r, g, b] = channels.map((c) =>
    c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const AA = 4.5;

describe("Cacti theme", () => {
  it("maps the light semantic tokens", () => {
    const theme = createTheme(createCactiThemeOptions("light"));
    expect(theme.palette.primary.main).toBe(CACTI_TOKENS.green700);
    expect(theme.palette.background.default).toBe("#ffffff");
    expect(theme.palette.text.primary).toBe(CACTI_TOKENS.ink900);
    expect(theme.palette.divider).toBe(CACTI_TOKENS.ink100);
    expect(theme.palette.header).toEqual({
      background: CACTI_TOKENS.green700,
      foreground: "#ffffff",
      active: "#ffffff",
    });
    expect(theme.palette.code.background).toBe(CACTI_TOKENS.ink900);
  });

  it("maps the dark semantic tokens", () => {
    const theme = createTheme(createCactiThemeOptions("dark"));
    expect(theme.palette.mode).toBe("dark");
    expect(theme.palette.primary.main).toBe(CACTI_TOKENS.green500);
    expect(theme.palette.primary.contrastText).toBe(CACTI_TOKENS.ink900);
    expect(theme.palette.background).toMatchObject({
      default: CACTI_TOKENS.ink900,
      paper: CACTI_TOKENS.ink700,
    });
    expect(theme.palette.text.primary).toBe(CACTI_TOKENS.paper);
    expect(theme.palette.header.background).toBe(CACTI_TOKENS.ink700);
  });

  it("keeps filled primary buttons at AA contrast (white on green-700 is only 4.01:1)", () => {
    expect(contrast("#ffffff", CACTI_TOKENS.green700)).toBeLessThan(AA);

    const light = createCactiThemeOptions("light");
    const overrides = light.components?.MuiButton?.styleOverrides as Record<
      string,
      Record<string, unknown>
    >;
    const buttonBg = overrides.containedPrimary.backgroundColor as string;
    expect(contrast("#ffffff", buttonBg)).toBeGreaterThanOrEqual(AA);
    // Text buttons and links use the same AA-safe green on white.
    expect(
      contrast(overrides.textPrimary.color as string, "#ffffff"),
    ).toBeGreaterThanOrEqual(AA);

    const dark = createTheme(createCactiThemeOptions("dark"));
    expect(
      contrast(dark.palette.primary.contrastText, dark.palette.primary.main),
    ).toBeGreaterThanOrEqual(AA);
  });

  it("keeps body, muted and error text at AA on their surfaces in both modes", () => {
    for (const mode of ["light", "dark"] as const) {
      const p = createTheme(createCactiThemeOptions(mode)).palette;
      for (const [label, fg] of [
        ["text.primary", p.text.primary],
        ["text.secondary", p.text.secondary],
        ["error.main", p.error.main],
      ] as const) {
        expect(
          contrast(fg, p.background.paper),
          `${mode} ${label}`,
        ).toBeGreaterThanOrEqual(AA);
      }
    }
  });
});

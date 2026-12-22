import { describe, expect, it } from "vite-plus/test";

import { parseThemeColor, themeContrastRatio, themeOklchToRgb } from "./themeColors.ts";
import { YORU_THEME, type ThemeColorRole } from "./themePalettes.ts";

const PAIRS: ReadonlyArray<readonly [ThemeColorRole, ThemeColorRole]> = [
  ["text", "canvas"],
  ["text", "surfaceRaised"],
  ["textMuted", "canvas"],
  ["textMuted", "surfaceRaised"],
  ["textMuted", "accentSurface"],
  ["accent", "canvas"],
  ["accentForeground", "accent"],
  ["errorForeground", "errorSurface"],
  ["warningForeground", "warningSurface"],
  ["updateForeground", "updateSurface"],
  ["messageForeground", "messageSurface"],
  ["messageActionForeground", "messageAction"],
  ["messageActionForeground", "messageActionHover"],
  ["codeForeground", "codeBackground"],
  ["searchMatchForeground", "searchMatchBackground"],
  ["searchMatchActiveForeground", "searchMatchActiveBackground"],
  ["sidebarMutedForeground", "sidebar"],
  ["sidebarMutedForeground", "sidebarRowHover"],
  ["sidebarMutedForeground", "sidebarRowSelected"],
  ["terminalForeground", "terminalSelection"],
];

describe("Yoru theme", () => {
  it.each([
    ["Hiru (light)", YORU_THEME.colors],
    ["Yoru (dark)", YORU_THEME.variants!.dark!],
  ] as const)("keeps text readable in %s", (_name, colors) => {
    for (const [text, surface] of PAIRS) {
      const ratio = themeContrastRatio(
        themeOklchToRgb(parseThemeColor(colors[text])!.color),
        themeOklchToRgb(parseThemeColor(colors[surface])!.color),
      );
      expect(ratio, `${text} on ${surface}`).toBeGreaterThanOrEqual(4.5);
    }
  });
});

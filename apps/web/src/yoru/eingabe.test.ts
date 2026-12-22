import { describe, expect, it } from "vite-plus/test";

import { alsUmgebung, istBrainDump } from "./eingabe";

describe("alsUmgebung", () => {
  it("round-trips text that would break a shell or a cut", () => {
    const eingabe = { dump: '"; rm -rf ~ $(x) `y` äöü 🌙\n'.repeat(900) };
    const env = alsUmgebung(eingabe);
    const werte = Object.values(env);
    expect(werte.length).toBeGreaterThan(1);
    expect(werte.every((wert) => wert.length <= 8_192 && /^[\w%.!~*'()-]+$/.test(wert))).toBe(true);
    const text = werte.map((_, i) => env[`YORU_EINGABE_${i}`]).join("");
    expect(JSON.parse(decodeURIComponent(text))).toEqual(eingabe);
  });
});

describe("istBrainDump", () => {
  const lang = "wort ".repeat(120);
  it("offers long loose text only", () => {
    expect(istBrainDump(lang)).toBe(true);
    expect(istBrainDump("wort ".repeat(119))).toBe(false);
    expect(istBrainDump(`/loop ${lang}`)).toBe(false);
    expect(istBrainDump(`AUFTRAG\n${lang}`)).toBe(false);
  });
});

/** Below the server's limit for one terminal variable (8192). */
const STUECK = 8_000;
const MIN_WOERTER = 120;
/** Longer text would not fit the terminal's variables safely. */
const MAX_ZEICHEN = 40_000;

/** The input as terminal variables; percent-encoded, so cutting it never splits a character. */
export function alsUmgebung(eingabe: unknown): Record<string, string> {
  const text = encodeURIComponent(JSON.stringify(eingabe));
  const env: Record<string, string> = {};
  for (let i = 0; i * STUECK < text.length; i += 1) {
    env[`YORU_EINGABE_${i}`] = text.slice(i * STUECK, (i + 1) * STUECK);
  }
  return env;
}

/** Same rule as istBrainDump in the Zentrale's brain-dump mod: long, no command, not shaped yet. */
export function istBrainDump(text: string): boolean {
  const t = text.trim();
  if (t.startsWith("/") || t.includes("AUFTRAG\n") || t.length > MAX_ZEICHEN) return false;
  return t.split(/\s+/).length >= MIN_WOERTER;
}

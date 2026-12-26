import type { OrchestrationV2ProviderTurnTokenUsage } from "@t3tools/contracts/orchestrationV2";
import { remainingPercent } from "@t3tools/shared/usageLimits";
import { limitsNotice } from "@t3tools/shared/usageLimitsCopy";

import {
  nextPoolReset,
  type ThreadDetailsLimits,
} from "../components/chat/ThreadDetailsUsage.logic";

type Verbrauch = Pick<
  OrchestrationV2ProviderTurnTokenUsage,
  "promptCacheTtlMs" | "promptCacheExpiresAt" | "updatedAt"
>;

/**
 * When the prompt cache runs out. A request served fully from cache refreshes it without
 * reporting a lifetime, so the last known one then counts from that request as an estimate.
 */
export function cacheEnde(
  letzter: Verbrauch | null,
  verlauf: ReadonlyArray<Verbrauch>,
): { readonly ms: number; readonly geschaetzt: boolean } | null {
  if (letzter === null) return null;
  const genau = Date.parse(letzter.promptCacheExpiresAt ?? "");
  if (Number.isFinite(genau)) return { ms: genau, geschaetzt: false };
  const dauer =
    letzter.promptCacheTtlMs ??
    verlauf.findLast((eintrag) => eintrag.promptCacheTtlMs !== undefined)?.promptCacheTtlMs;
  const ms = Date.parse(letzter.updatedAt) + (dauer ?? Number.NaN);
  return Number.isFinite(ms) ? { ms, geschaetzt: true } : null;
}

/** 52:10, or 1:02:03 from an hour on. */
export function uhrText(ms: number): string {
  const sekunden = Math.ceil(ms / 1000);
  const zwei = (wert: number) => String(wert).padStart(2, "0");
  const stunden = Math.floor(sekunden / 3600);
  const rest = `${zwei(Math.floor(sekunden / 60) % 60)}:${zwei(sekunden % 60)}`;
  return stunden > 0 ? `${stunden}:${rest}` : rest;
}

/** The session window and the general weekly window, whichever the provider reports. */
export function kontingent(grenzen: ThreadDetailsLimits | null, jetzt: number) {
  if (grenzen === null) return [];
  if (grenzen.kind === "instance" && limitsNotice(grenzen.limits) !== null) return [];
  const fenster = grenzen.kind === "pool" ? grenzen.windows : grenzen.limits.windows;
  const woche = fenster.filter((eintrag) => eintrag.kind === "weekly");
  return [
    { name: "5 h", eintrag: fenster.find((eintrag) => eintrag.kind === "session") },
    // Claude also reports weekly windows for single models; seven_day is the general one.
    { name: "Woche", eintrag: woche.find((eintrag) => eintrag.id === "seven_day") ?? woche[0] },
  ].flatMap(({ name, eintrag }) => {
    if (eintrag === undefined) return [];
    if ("members" in eintrag) {
      const naechste = nextPoolReset(eintrag, jetzt);
      return [{ name, rest: eintrag.remainingPercent, resetMs: naechste?.at ?? Number.NaN }];
    }
    return [{ name, rest: remainingPercent(eintrag), resetMs: Date.parse(eintrag.resetsAt ?? "") }];
  });
}

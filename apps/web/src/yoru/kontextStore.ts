import { create } from "zustand";

import { rufeHelfer } from "./helfer";
import type { Verlauf } from "./kontext";

// Each reading starts a short process on the machine; in between, the last split scales along.
const SCHRITT_TOKENS = 10_000;

interface KontextState {
  /** By Claude session, so switching threads shows the last known split at once. */
  readonly verlaeufe: Readonly<Record<string, Verlauf>>;
  /** Reads the transcript unless that was done at about this many tokens. */
  readonly lade: (sitzung: string, tokens: number) => Promise<void>;
}

const gelesenBei = new Map<string, number>();

export const useKontextStore = create<KontextState>((set) => ({
  verlaeufe: {},
  lade: async (sitzung, tokens) => {
    if (Math.abs(tokens - (gelesenBei.get(sitzung) ?? Infinity)) < SCHRITT_TOKENS) return;
    gelesenBei.set(sitzung, tokens);
    try {
      const verlauf = await rufeHelfer("kontext", { sitzung });
      set(({ verlaeufe }) => ({ verlaeufe: { ...verlaeufe, [sitzung]: verlauf } }));
    } catch {
      // Without a split the bar shows the total in one color.
    }
  },
}));

import { create } from "zustand";

import { rufeHelfer, type Stand } from "./helfer";

const FRISCH_MS = 2 * 60_000;

interface AufgabenState {
  readonly stand: Stand | null;
  readonly geladenUm: number;
  readonly laedt: boolean;
  readonly fehler: string | null;
  /** Reads again when the last answer is older than two minutes, or always with `sofort`. */
  readonly lade: (sofort?: boolean) => Promise<void>;
}

export const useAufgabenStore = create<AufgabenState>((set, get) => ({
  stand: null,
  geladenUm: 0,
  laedt: false,
  fehler: null,
  lade: async (sofort = false) => {
    const { laedt, geladenUm } = get();
    if (laedt || (!sofort && Date.now() - geladenUm < FRISCH_MS)) return;
    set({ laedt: true, fehler: null });
    try {
      set({ stand: await rufeHelfer("aufgaben", {}), geladenUm: Date.now() });
    } catch (fehler) {
      set({ fehler: fehler instanceof Error ? fehler.message : String(fehler) });
    } finally {
      set({ laedt: false });
    }
  },
}));

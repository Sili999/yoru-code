const HOECHSTENS = 5;

/** Chosen projects first, so a filter stays visible, then those with chats by last use, then empty ones. */
export function sichtbareProjekte<
  T extends {
    readonly an: boolean;
    readonly chats: readonly unknown[];
    readonly zuletzt: string;
  },
>(projekte: readonly T[]): T[] {
  return projekte
    .toSorted(
      (a, b) =>
        Number(b.an) - Number(a.an) ||
        Number(b.chats.length > 0) - Number(a.chats.length > 0) ||
        b.zuletzt.localeCompare(a.zuletzt),
    )
    .slice(0, HOECHSTENS);
}

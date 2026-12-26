import { describe, expect, it } from "vite-plus/test";

import { cacheEnde, uhrText } from "./anzeige";

const um = (minute: number) => new Date(Date.UTC(2026, 0, 1, 12, minute)).toISOString();

describe("cacheEnde", () => {
  const frueher = { updatedAt: um(0), promptCacheTtlMs: 3_600_000, promptCacheExpiresAt: um(59) };

  it("takes the reported end over its own estimate", () => {
    expect(cacheEnde(frueher, [frueher])).toEqual({ ms: Date.parse(um(59)), geschaetzt: false });
  });
  it("counts the last known lifetime from a request that only read the cache", () => {
    const nurGelesen = { updatedAt: um(10) };
    expect(cacheEnde(nurGelesen, [frueher, nurGelesen])).toEqual({
      ms: Date.parse(um(70)),
      geschaetzt: true,
    });
  });
  it("shows nothing for a provider that never reports a lifetime", () => {
    expect(cacheEnde({ updatedAt: um(0) }, [{ updatedAt: um(0) }])).toBeNull();
  });
});

it("formats the clock with and without hours", () => {
  expect([uhrText(228_000), uhrText(3_130_000), uhrText(3_723_000)]).toEqual([
    "03:48",
    "52:10",
    "1:02:03",
  ]);
});

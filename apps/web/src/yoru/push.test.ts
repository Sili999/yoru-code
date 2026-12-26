import { expect, it } from "vite-plus/test";

import { gueltigesThema, istWeg, threadLink } from "./push";

it("links to the thread in the phone app", () => {
  expect(threadLink("env-1", "thread:a/b")).toBe("t3code://threads/env-1/thread%3Aa%2Fb");
});

it("sends only when away", () => {
  expect([istWeg(true, 0, 1_000), istWeg(false, 0, 1_000), istWeg(true, 0, 120_000)]).toEqual([
    false,
    true,
    true,
  ]);
});

it("refuses topics that are short or not valid for ntfy", () => {
  expect([
    gueltigesThema("yoru"),
    gueltigesThema("a".repeat(64)),
    gueltigesThema("a".repeat(65)),
    gueltigesThema(`${"a".repeat(30)}/x`),
  ]).toEqual([false, true, false, false]);
});

import { describe, expect, it } from "vite-plus/test";

import { sichtbareProjekte } from "./projektwahl";

const projekt = (name: string, zuletzt = "", an = false) => ({
  name,
  an,
  zuletzt,
  chats: zuletzt ? [name] : [],
});
const namen = (projekte: ReturnType<typeof projekt>[]) =>
  sichtbareProjekte(projekte).map(({ name }) => name);

describe("sichtbareProjekte", () => {
  const leer = ["l1", "l2", "l3", "l4"].map((name) => projekt(name));
  const benutzt = [1, 2, 3, 4, 5, 6].map((tag) => projekt(`c${tag}`, `2026-12-0${tag}`));

  it("fills up to five with empty projects, after those with chats", () => {
    expect(namen([...leer, ...benutzt.slice(0, 2)])).toEqual(["c2", "c1", "l1", "l2", "l3"]);
  });

  it("shows only the last used when enough projects have chats", () => {
    expect(namen([...leer, ...benutzt])).toEqual(["c6", "c5", "c4", "c3", "c2"]);
  });

  it("keeps a chosen project visible even without chats", () => {
    expect(namen([...benutzt, projekt("gewaehlt", "", true)])).toEqual([
      "gewaehlt",
      "c6",
      "c5",
      "c4",
      "c3",
    ]);
  });
});

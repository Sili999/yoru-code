import { describe, expect, it } from "vite-plus/test";

import { kontextTeile, zaehleVerlauf } from "./kontext";

const zeile = (type: string, content: unknown, rest: object = {}, usage?: object) =>
  JSON.stringify({ type, ...rest, message: { content, ...(usage ? { usage } : {}) } });
const frage = zeile("user", "x".repeat(400));
const antwort = zeile(
  "assistant",
  [
    { type: "thinking", thinking: "x".repeat(50) },
    { type: "tool_use", input: { command: "x".repeat(100) } },
  ],
  {},
  { input_tokens: 100, cache_creation_input_tokens: 9_000, cache_read_input_tokens: 1_000 },
);

describe("zaehleVerlauf", () => {
  it("sorts the conversation by kind and takes the fixed part from the first request", () => {
    const ergebnis = zeile("user", [{ type: "tool_result", content: "x".repeat(300) }]);
    const nebenbei = zeile("user", "x".repeat(999), { isSidechain: true });
    expect(zaehleVerlauf([frage, antwort, ergebnis, nebenbei, '{"type":"us'].join("\n"))).toEqual({
      system: 10_000,
      tools: 400,
      nachrichten: 400,
      denken: 50,
    });
  });
  it("starts over after a compaction but keeps the fixed part", () => {
    const grenze = JSON.stringify({ type: "system", subtype: "compact_boundary" });
    expect(zaehleVerlauf([frage, antwort, grenze, frage].join("\n"))).toEqual({
      system: 10_000,
      tools: 0,
      nachrichten: 400,
      denken: 0,
    });
  });
  it("counts an image by a flat size instead of its base64", () => {
    const bild = { type: "image", source: { data: "x".repeat(900_000) } };
    const ergebnis = zeile("user", [{ type: "tool_result", content: [bild] }]);
    expect(zaehleVerlauf(ergebnis).tools).toBe(5_000);
  });
});

describe("kontextTeile", () => {
  const verlauf = { system: 10_000, tools: 600, nachrichten: 300, denken: 100 };

  it("splits the reported total without a remainder", () => {
    expect(kontextTeile(verlauf, 20_000)).toEqual([
      { art: "system", tokens: 10_000 },
      { art: "tools", tokens: 6_000 },
      { art: "nachrichten", tokens: 3_000 },
      { art: "denken", tokens: 1_000 },
    ]);
  });
  it("never shows more than the reported total", () => {
    expect(kontextTeile(verlauf, 8_000)).toEqual([{ art: "system", tokens: 8_000 }]);
  });
});

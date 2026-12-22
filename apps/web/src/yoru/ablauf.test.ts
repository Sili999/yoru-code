import { describe, expect, it } from "vite-plus/test";

import type { TimelineEntry } from "~/session-logic";

import { ablaufAus } from "./ablauf";

const werk = (runId: string, entry: Record<string, unknown>) =>
  ({
    kind: "work",
    id: "e",
    createdAt: "2026-01-01T00:00:00.000Z",
    entry: { id: "e", label: "Tool", tone: "tool", runId, ...entry },
  }) as unknown as TimelineEntry;

const lesen = (runId: string) => werk(runId, { itemType: "file_search", label: "Suche" });
const datei = (runId: string, pfad: string, additions: number) =>
  werk(runId, {
    itemType: "file_change",
    changedFiles: [pfad],
    structuredPayload: { type: "file_change", fileName: pfad, additions, deletions: 1 },
  });
const befehl = (runId: string, command: string) =>
  werk(runId, { itemType: "command_execution", command });

const basis = {
  runId: "neu",
  laeuft: false,
  wartet: false,
  wartetAuf: null,
  fehler: false,
  gesichert: null,
  workspaceRoot: undefined,
};
const staende = (ablauf: ReturnType<typeof ablaufAus>) =>
  ablauf?.schritte.map((schritt) => schritt.stand);

describe("ablaufAus", () => {
  it("counts only the latest run and adds up repeated edits of a file", () => {
    const ablauf = ablaufAus({
      ...basis,
      entries: [
        befehl("alt", "vp test"),
        lesen("neu"),
        datei("neu", "a.ts", 2),
        datei("neu", "a.ts", 3),
      ],
    });
    expect(staende(ablauf)).toEqual(["fertig", "fertig", "fertig"]);
    expect(ablauf?.dateien).toEqual([{ pfad: "a.ts", plus: 5, minus: 2 }]);
  });

  it("marks the newest step as current, also when it waits for the user", () => {
    const entries = [datei("neu", "a.ts", 1), lesen("neu")];
    expect(staende(ablaufAus({ ...basis, entries, laeuft: true }))?.[0]).toBe("jetzt");
    const wartend = ablaufAus({ ...basis, entries, laeuft: true, wartet: true });
    expect(wartend?.schritte[0]?.stand).toBe("wartet");
    expect(wartend?.schritte[4]?.stand).toBe("offen");
  });

  it("claims a check only for commands that check something", () => {
    const titel = (command: string) =>
      ablaufAus({ ...basis, entries: [befehl("neu", command)] })?.schritte[0]?.titel;
    expect(titel("vp test run")).toBe("Geprüft");
    expect(titel("git status")).toBe("Ausgeführt");
  });

  it("does not count thoughts and questions as work", () => {
    const entries = [
      lesen("neu"),
      werk("neu", { itemType: "reasoning", tone: "thinking" }),
      werk("neu", { itemType: "user_input_request" }),
    ];
    expect(staende(ablaufAus({ ...basis, entries, laeuft: true, wartet: true }))).toEqual([
      "wartet",
      "offen",
      "offen",
      "offen",
      "offen",
    ]);
  });

  it("marks the step whose approval is open, not the newest one in the queue", () => {
    const wartend = werk("neu", {
      itemType: "command_execution",
      command: "vp test",
      toolLifecycleStatus: "inProgress",
    });
    const ablauf = ablaufAus({
      ...basis,
      entries: [lesen("neu"), datei("neu", "a.ts", 1), wartend],
      laeuft: true,
      wartet: true,
      wartetAuf: "file-change",
    });
    expect(ablauf?.schritte.map((schritt) => schritt.titel)).toEqual([
      "Gelesen",
      "Planen",
      "Will ändern",
      "Prüfen",
      "Fertig",
    ]);
  });

  it("shows a stopped run as stopped and nothing for a plain answer", () => {
    const entries = [lesen("neu")];
    expect(ablaufAus({ ...basis, entries, fehler: true })?.schritte.at(-1)?.stand).toBe("fehler");
    expect(ablaufAus({ ...basis, entries: [] })).toBeNull();
  });
});

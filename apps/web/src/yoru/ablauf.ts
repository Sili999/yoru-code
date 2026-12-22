import { toolGroupAction } from "@t3tools/client-runtime/work-log/presentation";

import {
  timelineEntryRunId,
  workEntryDisplayLabel,
} from "~/components/chat/MessagesTimeline.logic";
import type { TimelineEntry, WorkLogEntry } from "~/session-logic";

export type SchrittId = "gelesen" | "geplant" | "geaendert" | "geprueft" | "fertig";
/** "offen" also covers a step the agent never needed. */
type SchrittStand = "fertig" | "jetzt" | "wartet" | "fehler" | "offen";

export interface Schritt {
  readonly id: SchrittId;
  readonly titel: string;
  readonly stand: SchrittStand;
  readonly kurz: string;
  /** The newest entries of this step; `kurz` holds the full count. */
  readonly teile: readonly string[];
}

export interface Datei {
  readonly pfad: string;
  readonly plus: number;
  readonly minus: number;
}

export interface Ablauf {
  readonly schritte: readonly Schritt[];
  readonly dateien: readonly Datei[];
}

/** The sidebar's own names for the active, working and settled threads. */
export const GRUPPEN = { beiDir: "Bei dir", laeuft: "Läuft", fertig: "Fertig" } as const;

const TEILE_HOECHSTENS = 12;
const PRUEFBEFEHL = /\b(tests?|vitest|jest|pytest|lint|typecheck|tsc|checks?|build|compile)\b/i;

function schrittVon(entry: WorkLogEntry): SchrittId | null {
  if (entry.itemType === "todo_list") return "geplant";
  switch (toolGroupAction(entry)) {
    case "read":
    case "file-search":
    case "code-search":
    case "search":
      return "gelesen";
    case "edit":
      return "geaendert";
    default:
      // Thoughts, questions and notices are entries too, but no step of the work.
      return entry.itemType === "command_execution" || entry.itemType === "dynamic_tool"
        ? "geprueft"
        : null;
  }
}

function dateienAus(entries: readonly WorkLogEntry[]): Datei[] {
  const summen = new Map<string, Datei>();
  for (const entry of entries) {
    const item = entry.structuredPayload;
    const pfade = entry.changedFiles ?? [];
    const zahlen =
      item?.type === "file_change" && pfade.length === 1
        ? { plus: item.additions ?? 0, minus: item.deletions ?? 0 }
        : { plus: 0, minus: 0 };
    for (const pfad of pfade) {
      const bisher = summen.get(pfad);
      summen.set(pfad, {
        pfad,
        plus: (bisher?.plus ?? 0) + zahlen.plus,
        minus: (bisher?.minus ?? 0) + zahlen.minus,
      });
    }
  }
  return [...summen.values()];
}

const anzahl = (n: number, eins: string, viele: string) => `${n} ${n === 1 ? eins : viele}`;

/**
 * The steps of the latest run, sorted by what its tools did. Agents report no phases, so a run may
 * return to an earlier step or skip one. Null for a run that used no tools and is over.
 */
export function ablaufAus(input: {
  readonly entries: readonly TimelineEntry[];
  readonly runId: string | null;
  readonly laeuft: boolean;
  readonly wartet: boolean;
  readonly fehler: boolean;
  /** The checkpoint's files, exact once the run is over. */
  readonly gesichert: readonly Datei[] | null;
  readonly workspaceRoot: string | undefined;
  readonly resolve?: Parameters<typeof workEntryDisplayLabel>[2];
}): Ablauf | null {
  const gruppen: Record<SchrittId, WorkLogEntry[]> = {
    gelesen: [],
    geplant: [],
    geaendert: [],
    geprueft: [],
    fertig: [],
  };
  let plan = false;
  let letzter: SchrittId | null = null;
  for (const entry of input.entries) {
    if (input.runId === null || timelineEntryRunId(entry) !== input.runId) continue;
    if (entry.kind === "proposed-plan") {
      plan = true;
      letzter = "geplant";
    }
    if (entry.kind !== "work") continue;
    const id = schrittVon(entry.entry);
    if (id === null) continue;
    gruppen[id].push(entry.entry);
    letzter = id;
  }
  const aktiv = input.laeuft || input.wartet;
  if (letzter === null && !aktiv) return null;

  const jetzt = letzter ?? (input.wartet ? "geplant" : "gelesen");
  const dateien =
    input.gesichert !== null && input.gesichert.length > 0 && !aktiv
      ? input.gesichert
      : dateienAus(gruppen.geaendert);
  const geprueft = gruppen.geprueft.some((entry) => PRUEFBEFEHL.test(entry.command ?? ""));

  const schritt = (id: SchrittId, titel: string, kurz: string, da: boolean): Schritt => {
    const stand =
      aktiv && id === jetzt ? (input.wartet ? "wartet" : "jetzt") : da ? "fertig" : "offen";
    return {
      id,
      titel,
      stand,
      kurz: stand === "wartet" ? "wartet auf dich" : stand === "jetzt" ? "läuft" : da ? kurz : "",
      teile: gruppen[id]
        .slice(-TEILE_HOECHSTENS)
        .map((entry) => workEntryDisplayLabel(entry, input.workspaceRoot, input.resolve)),
    };
  };
  const zahl = (id: SchrittId) => gruppen[id].length;
  return {
    dateien,
    schritte: [
      schritt(
        "gelesen",
        "Gelesen",
        anzahl(zahl("gelesen"), "Quelle", "Quellen"),
        zahl("gelesen") > 0,
      ),
      schritt("geplant", "Geplant", "Plan steht", plan || zahl("geplant") > 0),
      schritt(
        "geaendert",
        "Geändert",
        anzahl(dateien.length, "Datei", "Dateien"),
        zahl("geaendert") > 0,
      ),
      schritt(
        "geprueft",
        // Commands that check nothing must not read as a passed check.
        geprueft ? "Geprüft" : "Ausgeführt",
        anzahl(zahl("geprueft"), "Schritt", "Schritte"),
        zahl("geprueft") > 0,
      ),
      {
        id: "fertig",
        titel: input.fehler && !aktiv ? "Abgebrochen" : "Fertig",
        stand: aktiv ? "offen" : input.fehler ? "fehler" : "fertig",
        kurz: "",
        teile: [],
      },
    ],
  };
}

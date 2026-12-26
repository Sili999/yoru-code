import { executeAtomQuery, runAtomCommand } from "@t3tools/client-runtime/state/runtime";
import { ThreadId } from "@t3tools/contracts/baseSchemas";

import { randomUUID } from "~/lib/utils";
import { appAtomRegistry } from "~/rpc/atomRegistry";
import { readPrimaryEnvironmentId } from "~/state/environments";
import { projectEnvironment } from "~/state/projects";
import { terminalEnvironment } from "~/state/terminal";

import { alsUmgebung } from "./eingabe";
import type { Verlauf } from "./kontext";

/** `apps/web` of the checkout this bundle was built from; vite.config.ts fills it in. */
const ORDNER = import.meta.env.VITE_YORU_ORDNER as string;
const FADEN = ThreadId.make("yoru-helfer");
const STILL = { reportFailure: false };

export interface Frage {
  readonly q: string;
  readonly optionen: ReadonlyArray<string>;
}
export interface Antwort {
  readonly q: string;
  readonly a: string | null;
}
export interface Aufgabe {
  readonly id: string;
  readonly titel: string;
  readonly stufe: string;
  readonly kategorie: string;
  readonly beschreibung?: string;
  readonly unter: ReadonlyArray<string>;
  readonly datum?: string;
  readonly quelle?: string;
}
export interface Projekt {
  readonly id: string;
  readonly titel: string;
  readonly phase: string;
  readonly beschreibung?: string;
  readonly unter: ReadonlyArray<string>;
}
export interface Erledigt {
  readonly id: string;
  readonly titel: string;
  readonly datum?: string;
  readonly beleg?: string;
}
export interface Stand {
  readonly aufgaben: ReadonlyArray<Aufgabe>;
  readonly erledigt: ReadonlyArray<Erledigt>;
  readonly projekte: ReadonlyArray<Projekt>;
  readonly zahlen: { readonly ausgeblendet: number };
  readonly hinweise: ReadonlyArray<string>;
}

interface Befehle {
  aufgaben: { ein: Record<string, never>; aus: Stand };
  design: { ein: { design: string; bewegung: string }; aus: null };
  stimme: { ein: { an?: boolean }; aus: boolean };
  kontext: { ein: { sitzung: string }; aus: Verlauf };
  luecken: { ein: { dump: string }; aus: ReadonlyArray<Frage> };
  formen: { ein: { dump: string; antworten: ReadonlyArray<Antwort> }; aus: string };
}

/** Runs yoru/helfer.mjs on the primary machine. Throws with a sentence fit for the user. */
export async function rufeHelfer<B extends keyof Befehle>(
  befehl: B,
  eingabe: Befehle[B]["ein"],
  frist = 40_000,
): Promise<Befehle[B]["aus"]> {
  const environmentId = readPrimaryEnvironmentId();
  if (environmentId === null) throw new Error("Kein Rechner verbunden.");
  const id = `${befehl}-${randomUUID()}`;
  const terminal = { threadId: FADEN, terminalId: id };

  const offen = await runAtomCommand(
    appAtomRegistry,
    terminalEnvironment.open,
    { environmentId, input: { ...terminal, cwd: ORDNER, env: alsUmgebung(eingabe) } },
    STILL,
  );
  if (offen._tag !== "Success") throw new Error(`Kein Terminal in ${ORDNER} möglich.`);
  try {
    const geschrieben = await runAtomCommand(
      appAtomRegistry,
      terminalEnvironment.write,
      { environmentId, input: { ...terminal, data: `node yoru/helfer.mjs ${befehl} ${id}\r` } },
      STILL,
    );
    if (geschrieben._tag !== "Success") throw new Error("Der Helfer ließ sich nicht starten.");

    const ende = Date.now() + frist;
    while (Date.now() < ende) {
      await new Promise((weiter) => setTimeout(weiter, 400));
      const datei = await executeAtomQuery(
        appAtomRegistry,
        projectEnvironment.readFile({
          environmentId,
          input: { cwd: ORDNER, relativePath: `yoru/.antwort/${id}.json`, allowMissing: true },
        }),
        { refresh: true, reportFailure: false },
      );
      if (datei._tag !== "Success" || datei.value.exists === false) continue;
      if (datei.value.truncated) throw new Error("Die Antwort des Helfers ist zu groß.");
      const antwort = JSON.parse(datei.value.contents) as
        | { ok: true; wert: Befehle[B]["aus"] }
        | { ok: false; fehler: string };
      if (!antwort.ok) throw new Error(antwort.fehler);
      return antwort.wert;
    }
    throw new Error("Der Helfer hat nicht rechtzeitig geantwortet.");
  } finally {
    void runAtomCommand(
      appAtomRegistry,
      terminalEnvironment.close,
      { environmentId, input: { ...terminal, deleteHistory: true } },
      STILL,
    );
  }
}

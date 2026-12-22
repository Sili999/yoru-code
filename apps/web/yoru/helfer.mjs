#!/usr/bin/env node
// oxlint-disable t3code/namespace-node-imports, t3code/no-global-process-runtime -- A one-shot script outside the bundle; it runs with plain Node and no Effect.
// Yoru Code: runs the parts of the "Zentrale" repo that a web page cannot run itself.
// src/yoru/helfer.ts starts it in a hidden terminal and reads .antwort/<id>.json.
//
//   node yoru/helfer.mjs <aufgaben|design|luecken|formen> <id>
//
// Input is encodeURIComponent(JSON) in YORU_EINGABE_0..n, so user text never reaches a shell.
// The Zentrale is ZENTRALE_PFAD, or the folder Claude_Ressources next to this repo.

import { spawn } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const ANTWORTEN = join(import.meta.dirname, ".antwort");
const ZENTRALE =
  process.env.ZENTRALE_PFAD ?? resolve(import.meta.dirname, "../../../../Claude_Ressources");
const RAINMETER_THEMEN = { yoru: "Yoru", hiru: "Hiru", neon: "Neon" };
const RAINMETER_BEWEGUNG = { voll: "2", ruhig: "1", aus: "0" };

function liesEingabe(env) {
  let text = "";
  for (let i = 0; env[`YORU_EINGABE_${i}`] !== undefined; i += 1) text += env[`YORU_EINGABE_${i}`];
  return text === "" ? {} : JSON.parse(decodeURIComponent(text));
}

function starte(befehl, argumente, { cwd, eingabe = "", frist }) {
  return new Promise((fertig, scheitert) => {
    const kind = spawn(befehl, argumente, { cwd, windowsHide: true, timeout: frist });
    const aus = [];
    const fehler = [];
    kind.stdout.on("data", (stueck) => aus.push(stueck));
    kind.stderr.on("data", (stueck) => fehler.push(stueck));
    kind.on("error", scheitert);
    kind.on("close", (code) => {
      if (code === 0) return fertig(Buffer.concat(aus).toString("utf8"));
      const grund = Buffer.concat(fehler).toString("utf8").trim().split("\n").at(-1);
      scheitert(new Error(grund || (code === null ? "Zeit abgelaufen" : `Ende mit Code ${code}`)));
    });
    kind.stdin.on("error", () => {});
    kind.stdin.end(eingabe);
  });
}

function skript(pfad) {
  const voll = join(ZENTRALE, pfad);
  if (!existsSync(voll)) throw new Error(`Nicht gefunden: ${voll}`);
  return voll;
}

const brainDump = () => import(pathToFileURL(skript("mods/brain-dump/hooks/logik.ts")).href);

function frageClaude(system, eingabe, frist) {
  // The npm shim is a script, which Windows cannot spawn without a shell.
  const npm = join(
    homedir(),
    "AppData/Roaming/npm/node_modules/@anthropic-ai/claude-code/bin/claude.exe",
  );
  const argumente = ["-p", "--model", "sonnet", "--effort", "low", "--tools", "", "--safe-mode"];
  argumente.push("--no-session-persistence", "--output-format", "text", "--system-prompt", system);
  return starte(process.platform === "win32" && existsSync(npm) ? npm : "claude", argumente, {
    cwd: tmpdir(),
    eingabe,
    frist,
  });
}

const BEFEHLE = {
  aufgaben: async () => {
    const argumente = [skript("scripts/aufgaben.mjs"), "--json"];
    return JSON.parse(await starte(process.execPath, argumente, { cwd: ZENTRALE, frist: 30_000 }));
  },
  design: async ({ design, bewegung }) => {
    const thema = RAINMETER_THEMEN[design];
    const stufe = RAINMETER_BEWEGUNG[bewegung];
    if (!thema) throw new Error(`Unbekanntes Design: ${design}`);
    const argumente = [skript("design/yoru/rainmeter/thema.mjs"), thema, ...(stufe ? [stufe] : [])];
    await starte(process.execPath, argumente, { cwd: ZENTRALE, frist: 30_000 });
    return null;
  },
  luecken: async ({ dump }) => {
    const { LUECKEN_SYSTEM, liesFragen, lueckenPrompt } = await brainDump();
    return liesFragen(await frageClaude(LUECKEN_SYSTEM, lueckenPrompt(dump), 90_000));
  },
  formen: async ({ dump, antworten }) => {
    const { AUFTRAG_SYSTEM, auftragPrompt, liesAuftrag } = await brainDump();
    const roh = await frageClaude(AUFTRAG_SYSTEM, auftragPrompt(dump, antworten), 120_000);
    const auftrag = liesAuftrag(roh);
    if (auftrag === null) throw new Error("Im Auftrag fehlt ein Teil");
    return auftrag;
  },
};

const [befehl, id] = process.argv.slice(2);
if (!Object.hasOwn(BEFEHLE, befehl ?? "") || !/^[\w-]+$/.test(id ?? "")) {
  console.error("Aufruf: node yoru/helfer.mjs <aufgaben|design|luecken|formen> <id>");
  process.exit(1);
}
mkdirSync(ANTWORTEN, { recursive: true });
// Answers can hold private text: each call removes those older than ten minutes.
for (const name of readdirSync(ANTWORTEN)) {
  const pfad = join(ANTWORTEN, name);
  const stat = statSync(pfad, { throwIfNoEntry: false });
  if (stat && Date.now() - stat.mtimeMs > 600_000) rmSync(pfad, { force: true });
}
let antwort;
try {
  antwort = { ok: true, wert: await BEFEHLE[befehl](liesEingabe(process.env)) };
} catch (fehler) {
  antwort = { ok: false, fehler: fehler instanceof Error ? fehler.message : String(fehler) };
}
// Renamed into place, so the page never reads half an answer.
const ziel = join(ANTWORTEN, `${id}.json`);
writeFileSync(`${ziel}.neu`, JSON.stringify(antwort));
renameSync(`${ziel}.neu`, ziel);

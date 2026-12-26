// Push to the phone through ntfy.sh. The topic is the only secret: who knows it can read along.
import * as Schema from "effect/Schema";

import { readLocalStorageValue } from "~/hooks/useLocalStorage";

export const PUSH_KEY = "yoru:ntfy";
const WEG_NACH_MS = 2 * 60 * 1000;

export const pushThema = () => readLocalStorageValue(PUSH_KEY, "", Schema.String);
/** What ntfy accepts as a topic. Short ones are guessable, so they are refused. */
export const gueltigesThema = (thema: string) => /^[A-Za-z0-9_-]{20,64}$/.test(thema);
export const istWeg = (fokus: boolean, letzteEingabeMs: number, jetztMs: number) =>
  !fokus || jetztMs - letzteEingabeMs >= WEG_NACH_MS;

let letzteEingabeMs = Date.now();
if (typeof window !== "undefined") {
  const merke = () => {
    letzteEingabeMs = Date.now();
  };
  for (const art of ["pointerdown", "pointermove", "keydown", "wheel"]) {
    window.addEventListener(art, merke, { capture: true, passive: true });
  }
}

// Opens the thread in the phone app, which registers the `t3code` scheme.
export const threadLink = (environmentId: string, threadId: string) =>
  `t3code://threads/${encodeURIComponent(environmentId)}/${encodeURIComponent(threadId)}`;

export async function sende(
  thema: string,
  titel: string,
  text: string,
  wichtig: boolean,
  link?: string,
) {
  // Publishing as JSON keeps umlauts, and a plain string body needs no CORS preflight.
  const antwort = await fetch("https://ntfy.sh/", {
    method: "POST",
    body: JSON.stringify({
      topic: thema,
      title: titel,
      message: text,
      priority: wichtig ? 4 : 3,
      click: link,
    }),
  });
  if (!antwort.ok) throw new Error(`ntfy antwortet mit ${antwort.status}`);
}

/** Sends the kind, the project name and the thread's ids, never its title. */
export function pushWennWeg(
  titel: string,
  projekt: string | undefined,
  wichtig: boolean,
  link: string,
) {
  const thema = pushThema();
  if (!gueltigesThema(thema) || !istWeg(document.hasFocus(), letzteEingabeMs, Date.now())) return;
  void sende(thema, titel, projekt ?? "T3 Code", wichtig, link).catch((fehler: unknown) => {
    console.warn("[push] not sent", fehler);
  });
}

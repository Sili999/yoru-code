// oxlint-disable t3code/no-untranslated-copy -- Yoru Code's own dialog is German only
import * as Schema from "effect/Schema";
import { useRef, useState } from "react";

import { Button } from "~/components/ui/button";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from "~/components/ui/dialog";
import { Input } from "~/components/ui/input";
import { Spinner } from "~/components/ui/spinner";
import { useLocalStorage } from "~/hooks/useLocalStorage";

import { istBrainDump } from "./eingabe";
import { rufeHelfer, type Antwort, type Frage } from "./helfer";

export const BRAIN_DUMP_KEY = "yoru:brain-dump";

interface Angebot {
  readonly dump: string;
  readonly senden: () => void;
  readonly ersetzen: (auftrag: string) => boolean;
}

type Schritt =
  | { readonly art: "angebot"; readonly fehler?: string }
  | { readonly art: "arbeitet"; readonly text: string }
  | {
      readonly art: "fragen";
      readonly fragen: ReadonlyArray<Frage>;
      readonly antworten: ReadonlyArray<Antwort>;
    };

/**
 * Holds back a long, loose prompt and offers to shape it first, like the Zentrale's brain-dump
 * mod. `biete` returns true when it took over; the shaped text only fills the composer.
 */
export function useBrainDump() {
  const [an] = useLocalStorage(BRAIN_DUMP_KEY, true, Schema.Boolean);
  const [angebot, setAngebot] = useState<Angebot | null>(null);
  const biete = (neu: Angebot): boolean => {
    if (!an || !istBrainDump(neu.dump)) return false;
    setAngebot(neu);
    return true;
  };
  return {
    biete,
    dialog: angebot ? <BrainDumpDialog angebot={angebot} onClose={() => setAngebot(null)} /> : null,
  };
}

function BrainDumpDialog({ angebot, onClose }: { angebot: Angebot; onClose: () => void }) {
  const [schritt, setSchritt] = useState<Schritt>({ art: "angebot" });
  const [eigene, setEigene] = useState("");
  // Closing the dialog abandons the run: a late answer must not touch the composer.
  const offenRef = useRef(true);

  const schliesse = () => {
    offenRef.current = false;
    onClose();
  };
  const versuche = async (arbeit: () => Promise<void>) => {
    try {
      await arbeit();
    } catch (fehler) {
      if (!offenRef.current) return;
      const grund = fehler instanceof Error ? fehler.message : String(fehler);
      setSchritt({ art: "angebot", fehler: `Formen ging nicht: ${grund}` });
    }
  };
  const schreibe = (antworten: ReadonlyArray<Antwort>) =>
    versuche(async () => {
      setSchritt({ art: "arbeitet", text: "Schreibt den Auftrag …" });
      const auftrag = await rufeHelfer("formen", { dump: angebot.dump, antworten }, 130_000);
      if (!offenRef.current) return;
      if (!angebot.ersetzen(auftrag)) throw new Error("Der Text im Eingabefeld hat sich geändert.");
      schliesse();
    });
  const forme = async () => {
    setSchritt({ art: "arbeitet", text: "Sucht Lücken …" });
    // As in the mod: a failed search means no questions, not no result.
    const fragen = await rufeHelfer("luecken", { dump: angebot.dump }, 100_000).catch(() => []);
    if (!offenRef.current) return;
    if (fragen.length === 0) await schreibe([]);
    else setSchritt({ art: "fragen", fragen, antworten: [] });
  };
  const antworte = (a: string | null) => {
    if (schritt.art !== "fragen") return;
    const antworten = [...schritt.antworten, { q: schritt.fragen[schritt.antworten.length]!.q, a }];
    setEigene("");
    if (antworten.length === schritt.fragen.length) void schreibe(antworten);
    else setSchritt({ ...schritt, antworten });
  };

  const frage = schritt.art === "fragen" ? schritt.fragen[schritt.antworten.length] : undefined;

  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : schliesse())}>
      <DialogPopup className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {schritt.art === "fragen"
              ? `Frage ${schritt.antworten.length + 1} von ${schritt.fragen.length}`
              : "Brain-Dump"}
          </DialogTitle>
          <DialogDescription>
            {frage?.q ??
              "Das ist ein langer, loser Prompt. Erst in einen klaren Auftrag formen? Er landet im Eingabefeld, gesendet wird noch nichts."}
          </DialogDescription>
        </DialogHeader>
        {schritt.art === "arbeitet" ? (
          <DialogPanel>
            <p className="flex items-center gap-2 text-sm" role="status">
              <Spinner className="size-4" />
              {schritt.text}
            </p>
          </DialogPanel>
        ) : null}
        {schritt.art === "angebot" && schritt.fehler ? (
          <DialogPanel>
            <p className="text-sm text-destructive" role="alert">
              {schritt.fehler}
            </p>
          </DialogPanel>
        ) : null}
        {frage ? (
          <DialogPanel>
            <div className="flex flex-col gap-2">
              {frage.optionen.map((option) => (
                <Button
                  key={option}
                  className="justify-start"
                  onClick={() => antworte(option)}
                  variant="outline"
                >
                  {option}
                </Button>
              ))}
              <form
                className="flex gap-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  // The dialog sits inside the composer's React tree; its submit must stay here.
                  event.stopPropagation();
                  if (eigene.trim() !== "") antworte(eigene.trim());
                }}
              >
                <Input
                  aria-label="Eigene Antwort"
                  onChange={(event) => setEigene(event.target.value)}
                  placeholder="Eigene Antwort"
                  value={eigene}
                />
                <Button disabled={eigene.trim() === ""} type="submit" variant="outline">
                  Weiter
                </Button>
              </form>
            </div>
          </DialogPanel>
        ) : null}
        <DialogFooter>
          {schritt.art === "angebot" ? (
            <>
              <Button
                onClick={() => {
                  schliesse();
                  angebot.senden();
                }}
                variant="outline"
              >
                So senden
              </Button>
              <Button onClick={() => void forme()}>Formen</Button>
            </>
          ) : (
            <>
              <Button onClick={schliesse} variant="ghost">
                Abbrechen
              </Button>
              {frage ? (
                <Button onClick={() => antworte(null)} variant="outline">
                  Überspringen
                </Button>
              ) : null}
            </>
          )}
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}

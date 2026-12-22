// oxlint-disable t3code/no-untranslated-copy -- Yoru Code's own steps are German only
import {
  CheckIcon,
  CircleAlertIcon,
  EyeIcon,
  FileIcon,
  ListChecksIcon,
  PencilIcon,
  ShieldIcon,
  TerminalIcon,
  XIcon,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "~/components/ui/button";
import { SharedTooltipTrigger } from "~/components/ui/shared-tooltip";
import { cn } from "~/lib/utils";
import { observeVisibleAnimation } from "~/lib/visibleAnimation";

import type { Datei, Schritt, SchrittId } from "./ablauf";
import { useAblaufStore } from "./ablaufStore";

const ICONS: Record<SchrittId, LucideIcon> = {
  gelesen: EyeIcon,
  geplant: ListChecksIcon,
  geaendert: PencilIcon,
  geprueft: TerminalIcon,
  fertig: CheckIcon,
};
const FARBEN: Record<Schritt["stand"], string> = {
  fertig: "bg-success text-background",
  jetzt: "bg-info text-background",
  wartet: "bg-warning text-background",
  fehler: "bg-error text-background",
  offen: "bg-foreground/10 text-muted-foreground",
};

function Orb() {
  return (
    <span ref={observeVisibleAnimation} className="yoru-orb" aria-hidden>
      <i />
      <i />
      <i />
      <i />
    </span>
  );
}

function Knoten({ schritt, className }: { schritt: Schritt; className?: string }) {
  const Icon =
    schritt.stand === "wartet"
      ? ShieldIcon
      : schritt.stand === "fehler"
        ? CircleAlertIcon
        : ICONS[schritt.id];
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-7 shrink-0 place-items-center rounded-full transition-colors duration-300",
        FARBEN[schritt.stand],
        className,
      )}
    >
      {schritt.stand === "jetzt" ? <Orb /> : <Icon className="size-3.5" />}
    </span>
  );
}

/** The round status mark before a chat. Decorative: the row's label names the status. */
export function ChatMarke({
  laeuft,
  className,
  children,
}: {
  laeuft: boolean;
  className: string | undefined;
  /** The status icon; a chat without one is read and at rest. */
  children: ReactNode;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "absolute start-2 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-full bg-foreground/8",
        className ?? "text-muted-foreground/60",
      )}
    >
      {laeuft ? <Orb /> : (children ?? <CheckIcon className="size-3.5" />)}
    </span>
  );
}

const insBild = (node: HTMLLIElement | null) => node?.scrollIntoView({ block: "nearest" });

/** The open chat's steps, listed right under its row. */
export function AblaufListe({ threadKey }: { threadKey: string }) {
  const ablauf = useAblaufStore((state) => state.ablaeufe.get(threadKey));
  const gezeigt = useAblaufStore((state) =>
    state.gezeigt?.threadKey === threadKey ? state.gezeigt.id : null,
  );
  const zeige = useAblaufStore((state) => state.zeige);
  if (ablauf === undefined) return null;
  return (
    <li
      ref={insBild}
      className="yoru-ein mb-1 list-none rounded-md bg-sidebar-row-active/60 px-2 py-1"
    >
      <ol aria-label="Ablauf">
        {ablauf.schritte.map((schritt) => (
          <li key={schritt.id}>
            <button
              type="button"
              aria-pressed={gezeigt === schritt.id}
              disabled={schritt.id === "fertig" || schritt.stand === "offen"}
              onClick={() => zeige(threadKey, schritt.id)}
              className={cn(
                "flex min-h-9 w-full items-center gap-2.5 rounded-md pe-2 text-start text-sm outline-none enabled:cursor-pointer enabled:hover:bg-sidebar-row-hover focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                gezeigt === schritt.id && "bg-foreground/12",
              )}
            >
              <Knoten schritt={schritt} />
              <span
                className={cn(
                  "font-medium",
                  schritt.stand === "offen" ? "text-muted-foreground" : "text-sidebar-foreground",
                )}
              >
                {schritt.titel}
              </span>
              <span
                className={cn(
                  "min-w-0 flex-1 truncate text-end text-xs tabular-nums",
                  schritt.stand === "wartet" ? "font-medium text-warning" : "text-muted-foreground",
                )}
              >
                {schritt.kurz}
              </span>
            </button>
          </li>
        ))}
      </ol>
    </li>
  );
}

function DateiZeile({ datei, groesste }: { datei: Datei; groesste: number }) {
  // Some agents report the file but not its line counts.
  const gezaehlt = datei.plus + datei.minus > 0;
  const breite = (zahl: number) => `${(zahl / groesste) * 100}%`;
  return (
    <li className="flex flex-col gap-1.5">
      <span className="flex items-center gap-2 text-sm">
        <FileIcon aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
        <SharedTooltipTrigger
          render={<span className="min-w-0 flex-1 truncate font-medium" />}
          label={datei.pfad}
        >
          {datei.pfad.split(/[\\/]/).at(-1)}
        </SharedTooltipTrigger>
        {gezaehlt ? (
          <>
            <span className="text-success tabular-nums">+{datei.plus}</span>
            <span className="text-error tabular-nums">−{datei.minus}</span>
          </>
        ) : null}
      </span>
      {gezaehlt ? (
        <span aria-hidden className="flex h-1.5 gap-0.5">
          <span className="rounded-full bg-success" style={{ width: breite(datei.plus) }} />
          <span className="rounded-full bg-error" style={{ width: breite(datei.minus) }} />
        </span>
      ) : null}
    </li>
  );
}

/** What the step picked in the sidebar did, above the conversation. */
export function AblaufDetail({ threadKey }: { threadKey: string | null }) {
  const gezeigt = useAblaufStore((state) => state.gezeigt);
  const ablauf = useAblaufStore((state) =>
    threadKey === null ? undefined : state.ablaeufe.get(threadKey),
  );
  const schliesse = useAblaufStore((state) => state.schliesse);
  if (gezeigt === null || gezeigt.threadKey !== threadKey) return null;
  const schritt = ablauf?.schritte.find((eintrag) => eintrag.id === gezeigt.id);
  if (ablauf === undefined || schritt === undefined) return null;
  const dateien = schritt.id === "geaendert" ? ablauf.dateien : [];
  const groesste = Math.max(1, ...dateien.map((datei) => datei.plus + datei.minus));
  return (
    // The composer's lane keeps clear of the thread details panel.
    <div className="chat-composer-lane shrink-0 pt-3 pb-1">
      <section
        key={schritt.id}
        aria-label={schritt.titel}
        className="yoru-ein chat-content-lane flex max-h-[40vh] flex-col gap-3 overflow-y-auto rounded-xl bg-muted p-4 text-foreground"
      >
        <header className="flex items-center gap-3">
          <Knoten schritt={schritt} className="size-9" />
          <h2 className="flex-1 font-medium">{schritt.titel}</h2>
          <span className="text-sm text-muted-foreground">{schritt.kurz}</span>
          <Button size="icon-xs" variant="ghost-muted" aria-label="Schließen" onClick={schliesse}>
            <XIcon />
          </Button>
        </header>
        {dateien.length > 0 ? (
          <ul className="flex flex-col gap-3">
            {dateien.map((datei) => (
              <DateiZeile key={datei.pfad} datei={datei} groesste={groesste} />
            ))}
          </ul>
        ) : schritt.teile.length > 0 ? (
          <ul className="flex flex-wrap gap-1.5">
            {schritt.teile.map((teil, index) => (
              <li
                // oxlint-disable-next-line react/no-array-index-key -- the same command can run twice
                key={index}
                className="flex max-w-full items-start gap-1.5 rounded-lg bg-background px-2.5 py-1 text-sm"
              >
                {teil.fehler ? (
                  <CircleAlertIcon aria-hidden className="mt-0.5 size-4 shrink-0 text-error" />
                ) : null}
                <span className="line-clamp-2 min-w-0 break-words">{teil.text}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">Noch nichts zu zeigen.</p>
        )}
      </section>
    </div>
  );
}

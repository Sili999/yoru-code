// oxlint-disable t3code/no-untranslated-copy -- Yoru Code's own pages are German only
import { ChevronRightIcon } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";

import { WorkspaceBreadcrumb, WorkspaceBreadcrumbItem } from "~/components/WorkspaceBreadcrumb";
import { WorkspacePageContainer } from "~/components/WorkspacePageContainer";
import { WorkspacePageHeader } from "~/components/WorkspacePageHeader";
import { Button } from "~/components/ui/button";
import { RefreshIcon } from "~/components/ui/refresh-icon";
import { SidebarInset } from "~/components/ui/sidebar";
import { isElectron } from "~/env";
import { workspaceAreaProps } from "~/lib/workspaceFocus";

import { useAufgabenStore } from "./aufgabenStore";
import type { Aufgabe } from "./helfer";

const STUFEN = [
  { id: "jetzt", marke: "✦", name: "Jetzt", text: "text-warning", balken: "bg-warning" },
  { id: "pruefen", marke: "◆", name: "Prüfen", text: "text-destructive", balken: "bg-destructive" },
  {
    id: "spaeter",
    marke: "✧",
    name: "Später",
    text: "text-muted-foreground",
    balken: "bg-muted-foreground/40",
  },
] as const;

function Karte({ titel, children }: { titel: ReactNode; children: ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col gap-2 rounded-xl border border-border/70 bg-card/60 p-4">
      <h2 className="flex items-center gap-2 text-sm font-medium">{titel}</h2>
      {children}
    </section>
  );
}

function Zeile({
  titel,
  neben,
  beschreibung,
  unter = [],
  fuss,
}: {
  titel: string;
  neben?: string | undefined;
  beschreibung?: string | undefined;
  unter?: ReadonlyArray<string>;
  fuss?: string | undefined;
}) {
  return (
    <details className="group rounded-lg px-2 py-1.5 open:bg-accent/30 hover:bg-accent/20">
      <summary className="flex cursor-pointer list-none items-start gap-2 text-sm">
        <ChevronRightIcon className="mt-0.5 size-3.5 shrink-0 text-muted-foreground transition-transform group-open:rotate-90 motion-reduce:transition-none" />
        <span className="min-w-0 flex-1 break-words">
          {titel}
          {neben ? <span className="block text-xs text-muted-foreground">{neben}</span> : null}
        </span>
      </summary>
      <div className="flex flex-col gap-1.5 py-2 pl-5.5 text-xs text-muted-foreground">
        {beschreibung ? <p className="break-words whitespace-pre-wrap">{beschreibung}</p> : null}
        {unter.length > 0 ? (
          <ul className="list-disc pl-4">
            {unter.map((punkt) => (
              <li key={punkt} className="break-words">
                {punkt}
              </li>
            ))}
          </ul>
        ) : null}
        {fuss ? <p className="break-words opacity-80">{fuss}</p> : null}
      </div>
    </details>
  );
}

export function AufgabenPage() {
  const { stand, laedt, fehler, geladenUm, lade } = useAufgabenStore();
  const [gewaehlt, setGewaehlt] = useState<string | null>(null);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- opening the page reads the tasks from the machine
  useEffect(() => void lade(), [lade]);

  const zaehle = new Map<string, number>();
  for (const { kategorie } of stand?.aufgaben ?? []) {
    zaehle.set(kategorie, (zaehle.get(kategorie) ?? 0) + 1);
  }
  const kategorien = [...zaehle].toSorted((a, b) => b[1] - a[1]);
  // A category can lose its last task on reload; then everything shows again.
  const filter = gewaehlt !== null && zaehle.has(gewaehlt) ? gewaehlt : null;
  const sichtbar = (stand?.aufgaben ?? []).filter(
    (aufgabe) => filter === null || aufgabe.kategorie === filter,
  );
  const vonStufe = (stufe: string): ReadonlyArray<Aufgabe> =>
    sichtbar.filter((aufgabe) => aufgabe.stufe === stufe);

  return (
    <SidebarInset
      {...workspaceAreaProps("aufgaben", 1)}
      className="h-dvh min-h-0 overflow-hidden overscroll-y-none"
    >
      <div className="flex min-h-0 flex-1 flex-col bg-background">
        <WorkspacePageHeader electron={isElectron} className="relative bg-background">
          <WorkspaceBreadcrumb ariaLabel="Aufgaben">
            <WorkspaceBreadcrumbItem current>
              <h1 className="truncate">Aufgaben</h1>
            </WorkspaceBreadcrumbItem>
          </WorkspaceBreadcrumb>
          <div className="min-w-0 flex-1" />
          <div className="flex items-center gap-2 [-webkit-app-region:no-drag]">
            {geladenUm > 0 ? (
              <span className="text-xs text-muted-foreground">
                Stand {new Date(geladenUm).toLocaleTimeString("de-DE", { timeStyle: "short" })}
              </span>
            ) : null}
            <Button
              aria-label="Aufgaben neu laden"
              disabled={laedt}
              onClick={() => void lade(true)}
              size="icon-sm"
              variant="ghost"
            >
              <RefreshIcon refreshing={laedt} size="sm" />
            </Button>
          </div>
        </WorkspacePageHeader>

        <div className="topbar-scroll-fade scrollbar-gutter-both min-h-0 flex-1 overflow-y-auto">
          <WorkspacePageContainer width="expanded" className="min-h-full gap-4">
            {fehler ? (
              <p role="alert" className="text-sm text-destructive">
                Aufgaben nicht geladen: {fehler}
              </p>
            ) : null}
            {stand === null ? (
              laedt ? (
                <p className="text-sm text-muted-foreground">✶ Lädt die Aufgaben …</p>
              ) : null
            ) : (
              <>
                {stand.hinweise.map((hinweis) => (
                  <p key={hinweis} className="text-xs text-muted-foreground">
                    {hinweis}
                  </p>
                ))}
                <Karte titel="Überblick">
                  <div className="flex h-2 gap-0.5 overflow-hidden rounded-full" aria-hidden>
                    {STUFEN.map((stufe) => (
                      <span
                        key={stufe.id}
                        className={stufe.balken}
                        style={{ flexGrow: vonStufe(stufe.id).length }}
                      />
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <Button
                      aria-pressed={filter === null}
                      onClick={() => setGewaehlt(null)}
                      size="xs"
                      variant={filter === null ? "secondary" : "ghost"}
                    >
                      Alle {stand.aufgaben.length}
                    </Button>
                    {kategorien.map(([kategorie, anzahl]) => (
                      <Button
                        key={kategorie}
                        aria-pressed={filter === kategorie}
                        onClick={() => setGewaehlt(filter === kategorie ? null : kategorie)}
                        size="xs"
                        variant={filter === kategorie ? "secondary" : "ghost"}
                      >
                        {kategorie} {anzahl}
                      </Button>
                    ))}
                  </div>
                </Karte>
                <div className="grid items-start gap-4 lg:grid-cols-3">
                  {STUFEN.map((stufe) => {
                    const aufgaben = vonStufe(stufe.id);
                    return (
                      <Karte
                        key={stufe.id}
                        titel={
                          <>
                            <span className={stufe.text} aria-hidden>
                              {stufe.marke}
                            </span>
                            {stufe.name}
                            <span className="text-muted-foreground">{aufgaben.length}</span>
                          </>
                        }
                      >
                        {aufgaben.length === 0 ? (
                          <p className="px-2 text-xs text-muted-foreground">Nichts offen</p>
                        ) : (
                          aufgaben.map((aufgabe) => (
                            <Zeile
                              key={aufgabe.id}
                              titel={aufgabe.titel}
                              neben={filter === null ? aufgabe.kategorie : undefined}
                              beschreibung={aufgabe.beschreibung}
                              unter={aufgabe.unter}
                              fuss={[aufgabe.datum, aufgabe.quelle].filter(Boolean).join(" · ")}
                            />
                          ))
                        )}
                      </Karte>
                    );
                  })}
                </div>
                <div className="grid items-start gap-4 lg:grid-cols-2">
                  <Karte titel={`Projekte ${stand.projekte.length}`}>
                    {stand.projekte.map((projekt) => (
                      <Zeile
                        key={projekt.id}
                        titel={projekt.titel}
                        neben={projekt.phase}
                        beschreibung={projekt.beschreibung}
                        unter={projekt.unter}
                      />
                    ))}
                  </Karte>
                  <Karte titel={`✿ Zuletzt erledigt ${stand.erledigt.length}`}>
                    {stand.erledigt.map((punkt) => (
                      <Zeile
                        key={punkt.id}
                        titel={punkt.titel}
                        neben={punkt.datum}
                        beschreibung={punkt.beleg}
                      />
                    ))}
                  </Karte>
                </div>
                {stand.zahlen.ausgeblendet > 0 ? (
                  <p className="text-xs text-muted-foreground">
                    {stand.zahlen.ausgeblendet} ältere Einträge ausgeblendet
                  </p>
                ) : null}
              </>
            )}
          </WorkspacePageContainer>
        </div>
      </div>
    </SidebarInset>
  );
}

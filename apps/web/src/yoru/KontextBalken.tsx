// oxlint-disable t3code/no-untranslated-copy -- Yoru Code's own bar is German only
import type { ContextWindowSnapshot } from "@t3tools/client-runtime/state/context-window";
import type { ThreadStructure } from "@t3tools/client-runtime/state/models";
import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import { useEffect } from "react";

import { ThreadDetailsSection } from "~/components/chat/ThreadDetailsSection";
import { Tooltip, TooltipPopup, TooltipTrigger } from "~/components/ui/tooltip";
import { useFormattingLocale } from "~/i18n/I18nProvider";
import { formatContextWindowTokens } from "~/lib/contextWindow";
import { cn } from "~/lib/utils";
import { useThreadStructureValue } from "~/state/entities";
import { usePrimaryEnvironmentId } from "~/state/environments";

import { type Art, kontextTeile } from "./kontext";
import { useKontextStore } from "./kontextStore";

const NAMEN: Record<Art, string> = {
  system: "System",
  tools: "Tools",
  nachrichten: "Nachrichten",
  denken: "Denken",
};
// Checked for color blindness as neighbors in this order, on light and dark cards.
const FARBEN: Record<Art, string> = {
  system: "bg-[#257de0] dark:bg-[#338ced]",
  tools: "bg-[#f47230] dark:bg-[#e76624]",
  nachrichten: "bg-[#00b894] dark:bg-[#00a888]",
  denken: "bg-[#f2a600] dark:bg-[#d28e05]",
};
function claudeSitzung(structure: ThreadStructure | null): string | null {
  const ref = structure?.providerThreads.find(
    (thread) => thread.id === structure.thread.activeProviderThreadId,
  )?.nativeThreadRef;
  return ref?.driver === "claudeAgent" ? ref.nativeId : null;
}

/** The context window as one bar, colored by what fills it. */
export function KontextBalken({
  usage,
  threadRef,
}: {
  readonly usage: ContextWindowSnapshot;
  readonly threadRef: ScopedThreadRef;
}) {
  const locale = useFormattingLocale();
  const hier = usePrimaryEnvironmentId() === threadRef.environmentId;
  const claude = useThreadStructureValue(threadRef, claudeSitzung);
  const sitzung = hier ? claude : null;
  const verlauf = useKontextStore((state) =>
    sitzung === null ? undefined : state.verlaeufe[sitzung],
  );
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- the split is read from a file on the machine as the context grows
  useEffect(() => {
    if (sitzung !== null) void useKontextStore.getState().lade(sitzung, usage.usedTokens);
  }, [sitzung, usage.usedTokens]);

  const max = usage.maxTokens || null;
  const prozent = max === null ? 100 : Math.min(100, (usage.usedTokens / max) * 100);
  const grenze = usage.autoCompactThreshold ?? null;
  const teile = verlauf ? kontextTeile(verlauf, usage.usedTokens) : [];
  const kurz = (tokens: number) => formatContextWindowTokens(tokens, locale);
  const gesamt = max === null ? kurz(usage.usedTokens) : `${kurz(usage.usedTokens)} / ${kurz(max)}`;
  const anteile = teile.map(({ art, tokens }) => ({
    art,
    text: `${kurz(tokens)} (${Math.round((tokens / usage.usedTokens) * 100)} %)`,
  }));
  return (
    <ThreadDetailsSection
      headingId="yoru-kontext-heading"
      title="Kontext"
      showHeading={false}
      data-thread-details-compact-rows
    >
      <Tooltip>
        <TooltipTrigger
          render={
            <div
              role="img"
              tabIndex={0}
              aria-label={[
                `Kontext: ${gesamt} Tokens`,
                ...anteile.map(({ art, text }) => `${NAMEN[art]} ${text}`),
              ].join(". ")}
              className="flex flex-col gap-1.5 rounded-lg px-2.5 py-1 text-xs outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            />
          }
        >
          <span className="flex justify-between gap-3">
            <span className="text-muted-foreground">Kontext</span>
            <span
              className={cn(
                "font-medium tabular-nums",
                max !== null && prozent >= 90
                  ? "text-error-foreground"
                  : max !== null && prozent >= 80
                    ? "text-warning-foreground"
                    : "text-foreground/80",
              )}
            >
              {gesamt}
            </span>
          </span>
          <span className="relative h-2 rounded-full bg-muted-foreground/20 forced-colors:outline">
            <span
              className="absolute inset-y-0 start-0 flex gap-0.5 overflow-hidden rounded-full"
              style={{ width: `max(${prozent}%, 8px)` }}
            >
              {teile.length === 0 ? (
                <span className="grow bg-muted-foreground forced-colors:bg-[Highlight]" />
              ) : (
                teile.map(({ art, tokens }) => (
                  <span
                    key={art}
                    className={cn("basis-0 forced-color-adjust-none", FARBEN[art])}
                    style={{ flexGrow: tokens }}
                  />
                ))
              )}
            </span>
            {max !== null && grenze !== null && grenze < max ? (
              <span
                aria-hidden
                className="absolute -inset-y-0.5 w-px bg-foreground/75"
                style={{ insetInlineStart: `${(grenze / max) * 100}%` }}
              />
            ) : null}
          </span>
          {teile.length > 0 ? (
            <span className="flex flex-wrap gap-x-2.5 gap-y-0.5 text-2xs text-muted-foreground">
              {teile.map(({ art }) => (
                <span key={art} className="flex items-center gap-1">
                  <Punkt art={art} />
                  {NAMEN[art]}
                </span>
              ))}
            </span>
          ) : null}
        </TooltipTrigger>
        <TooltipPopup side="left" sideOffset={16} describesTrigger={false}>
          <div className="flex flex-col gap-0.5">
            <span className="text-foreground">
              Kontext{max === null ? "" : `: ${Math.round(prozent)} % belegt`}
            </span>
            {anteile.map(({ art, text }) => (
              <span key={art} className="flex items-center gap-1.5 text-muted-foreground">
                <Punkt art={art} />
                {NAMEN[art]}
                <span className="ms-auto ps-3 tabular-nums">{text}</span>
              </span>
            ))}
            {anteile.length > 0 ? (
              <span className="text-muted-foreground">Aufteilung geschätzt</span>
            ) : null}
            {grenze !== null ? (
              <span className="text-muted-foreground">Fasst ab {kurz(grenze)} zusammen</span>
            ) : null}
          </div>
        </TooltipPopup>
      </Tooltip>
    </ThreadDetailsSection>
  );
}

function Punkt({ art }: { readonly art: Art }) {
  return (
    <span
      aria-hidden
      className={cn("size-1.5 rounded-full forced-color-adjust-none", FARBEN[art])}
    />
  );
}

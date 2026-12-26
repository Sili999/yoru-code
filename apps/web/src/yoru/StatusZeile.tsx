// oxlint-disable t3code/no-untranslated-copy -- Yoru Code's own status line is German only
import { usageLimitDisplayPercent } from "@t3tools/shared/usageLimits";

import { resolveThreadDetailsLimits } from "~/components/chat/ThreadDetailsUsage.logic";
import { Tooltip, TooltipPopup, TooltipTrigger } from "~/components/ui/tooltip";
import { useNowMinute } from "~/hooks/useNowMinute";
import { useNowSecond } from "~/hooks/useNowSecond";
import { useClientSettings } from "~/hooks/useSettings";
import { cn } from "~/lib/utils";

import { type cacheEnde, kontingent, uhrText } from "./anzeige";

type Cache = NonNullable<ReturnType<typeof cacheEnde>>;
type Grenzen = Parameters<typeof resolveThreadDetailsLimits>;

/** Prompt cache clock and usage quota, one quiet line above the composer. */
export function StatusZeile({
  cache,
  providerInstanceId,
  model,
  providers,
  sources,
}: {
  readonly cache: Cache | null;
  readonly providerInstanceId: Grenzen[0];
  readonly model: Grenzen[1];
  readonly providers: Grenzen[2];
  readonly sources: Grenzen[3];
}) {
  const jetzt = Date.parse(`${useNowMinute()}:00Z`);
  const verbraucht = useClientSettings((settings) => settings.usageLimitsShowUsed);
  const werte = kontingent(
    resolveThreadDetailsLimits(providerInstanceId, model, providers, sources, jetzt),
    jetzt,
  );
  if (cache === null && werte.length === 0) return null;
  return (
    // The conversation scrolls behind the composer, so the line needs the page colour under it.
    <div className="mb-1.5 ms-1 flex w-fit max-w-full flex-wrap gap-x-4 gap-y-0.5 rounded-lg bg-background px-2.5 py-0.5 text-xs text-muted-foreground tabular-nums">
      {cache ? <CacheUhr cache={cache} /> : null}
      {werte.map(({ name, rest, resetMs }) => {
        const wert = (
          <>
            {name}{" "}
            <span
              className={cn(
                "font-medium",
                rest <= 10
                  ? "text-error-foreground"
                  : rest <= 20
                    ? "text-warning-foreground"
                    : "text-foreground",
              )}
            >
              {usageLimitDisplayPercent(rest, verbraucht)} % {verbraucht ? "verbraucht" : "übrig"}
            </span>
          </>
        );
        if (!(resetMs > jetzt)) return <span key={name}>{wert}</span>;
        return (
          <Tooltip key={name}>
            <TooltipTrigger
              render={
                <span
                  tabIndex={0}
                  className="rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                />
              }
            >
              {wert}
            </TooltipTrigger>
            <TooltipPopup>Setzt sich {resetText(resetMs, jetzt)} zurück</TooltipPopup>
          </Tooltip>
        );
      })}
    </div>
  );
}

// Its own component, so the tick each second renders nothing else.
function CacheUhr({ cache }: { readonly cache: Cache }) {
  const rest = cache.ms - useNowSecond();
  if (rest <= 0) return <span>Cache kalt</span>;
  return (
    <span>
      Cache{" "}
      <span className="font-medium text-foreground">
        {cache.geschaetzt ? "ca. " : ""}
        {uhrText(rest)}
      </span>
    </span>
  );
}

function resetText(ms: number, jetzt: number): string {
  const ziel = new Date(ms);
  const zeit = ziel.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
  if (ziel.toDateString() === new Date(jetzt).toDateString()) return `um ${zeit} Uhr`;
  const tag = ziel.toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" });
  return `am ${tag} um ${zeit} Uhr`;
}

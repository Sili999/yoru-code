// oxlint-disable t3code/no-untranslated-copy -- Yoru Code's own project row is German only
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import { groupIconFallbacks } from "@t3tools/client-runtime/state/project-grouping";
import { resolveThreadActivityTimestamp } from "@t3tools/client-runtime/state/thread-sort";
import { HouseIcon } from "lucide-react";

import { ProjectFavicon } from "~/components/ProjectFavicon";
import { groupSidebarThreadsByProject, resolveSidebarFolderDot } from "~/components/Sidebar.logic";
import { SharedTooltipTrigger } from "~/components/ui/shared-tooltip";
import type { SidebarProjectSnapshot } from "~/sidebarProjectGrouping";

const HOECHSTENS = 5;
const KNOPF =
  "relative grid h-9 min-w-0 flex-1 cursor-pointer place-items-center rounded-lg outline-none transition-colors duration-200 hover:bg-sidebar-row-hover focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring aria-pressed:bg-sidebar-row-active";

/** The projects used last, as icons. The filter menu beside the search still lists all of them. */
export function ProjektLeiste({
  groups,
  threads,
  gewaehlt,
  onWahl,
}: {
  groups: readonly SidebarProjectSnapshot[];
  threads: readonly EnvironmentThreadShell[];
  gewaehlt: readonly string[];
  onWahl: (keys: string[]) => void;
}) {
  const projekte = groupSidebarThreadsByProject(
    groups,
    threads.filter((thread) => thread.archivedAt === null),
    (group) => gewaehlt.includes(group.projectKey),
  ).map(({ group, threads: chats }) => ({
    group,
    chats,
    an: gewaehlt.includes(group.projectKey),
    zuletzt: chats.reduce((neueste, chat) => {
      const zeit = resolveThreadActivityTimestamp(chat) ?? "";
      return zeit > neueste ? zeit : neueste;
    }, ""),
  }));
  if (projekte.length < 2) return null;
  const sichtbar = new Set(
    projekte
      .toSorted((a, b) => Number(b.an) - Number(a.an) || b.zuletzt.localeCompare(a.zuletzt))
      .slice(0, HOECHSTENS),
  );
  return (
    <div
      role="group"
      aria-label="Projekte"
      className="mb-2 flex gap-0.5 rounded-xl bg-background/60 p-1"
    >
      <SharedTooltipTrigger
        render={
          <button
            type="button"
            aria-label="Alle Projekte"
            aria-pressed={gewaehlt.length === 0}
            onClick={() => onWahl([])}
            className={KNOPF}
          />
        }
        label="Alle Projekte"
      >
        <HouseIcon aria-hidden className="size-4" />
      </SharedTooltipTrigger>
      {/* By name, so icons keep their place while chats come and go. */}
      {projekte
        .filter((projekt) => sichtbar.has(projekt))
        .toSorted((a, b) => a.group.displayName.localeCompare(b.group.displayName))
        .map(({ group, chats, an }) => {
          const ruft = resolveSidebarFolderDot(chats) === "attention";
          return (
            <SharedTooltipTrigger
              key={group.projectKey}
              render={
                <button
                  type="button"
                  aria-label={ruft ? `${group.displayName}, braucht dich` : group.displayName}
                  aria-pressed={an}
                  onClick={() => onWahl(an ? [] : [group.projectKey])}
                  className={KNOPF}
                />
              }
              label={group.displayName}
            >
              <ProjectFavicon
                project={group}
                fallbackProjects={groupIconFallbacks(group.memberProjects, group)}
                className="size-5"
              />
              {ruft ? (
                <span
                  aria-hidden
                  className="absolute end-1.5 top-1 size-2 rounded-full bg-warning"
                />
              ) : null}
            </SharedTooltipTrigger>
          );
        })}
    </div>
  );
}

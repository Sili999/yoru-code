import { useMessages } from "gt-react";
import { type ComponentProps, useEffect } from "react";
import { create } from "zustand";

import type { MessagesTimeline } from "~/components/chat/MessagesTimeline";
import type { TimelineEntry } from "~/session-logic";

import { ablaufAus, type Ablauf, type SchrittId } from "./ablauf";

// Threads kept after they close, so going back shows their steps at once.
const HOECHSTENS = 8;

interface AblaufState {
  readonly ablaeufe: ReadonlyMap<string, Ablauf>;
  /** The step whose content the open chat shows. */
  readonly gezeigt: { readonly threadKey: string; readonly id: SchrittId } | null;
  readonly melde: (threadKey: string, ablauf: Ablauf | null) => void;
  readonly zeige: (threadKey: string, id: SchrittId) => void;
  readonly schliesse: () => void;
}

export const useAblaufStore = create<AblaufState>((set) => ({
  ablaeufe: new Map(),
  gezeigt: null,
  melde: (threadKey, ablauf) =>
    set((state) => {
      const bisher = state.ablaeufe.get(threadKey) ?? null;
      // Text deltas run this often; an equal result must not wake the sidebar.
      if (JSON.stringify(bisher) === JSON.stringify(ablauf)) return state;
      const naechste = new Map(state.ablaeufe);
      naechste.delete(threadKey);
      if (ablauf !== null) naechste.set(threadKey, ablauf);
      for (const alt of [...naechste.keys()].slice(0, -HOECHSTENS)) naechste.delete(alt);
      return { ablaeufe: naechste };
    }),
  zeige: (threadKey, id) =>
    set((state) => ({
      gezeigt:
        state.gezeigt?.threadKey === threadKey && state.gezeigt.id === id
          ? null
          : { threadKey, id },
    })),
  schliesse: () => set({ gezeigt: null }),
}));

/** Hands the open thread's steps from the timeline, which has the full work log, to the sidebar. */
export function useAblaufMelden(
  threadKey: string | null,
  entries: readonly TimelineEntry[],
  timeline: Pick<
    ComponentProps<typeof MessagesTimeline>,
    | "latestRun"
    | "isWorking"
    | "awaitingUser"
    | "awaitingRequestId"
    | "pendingApprovals"
    | "turnDiffSummaries"
    | "workspaceRoot"
  >,
) {
  const resolve = useMessages();
  const { latestRun, isWorking, awaitingUser, turnDiffSummaries, workspaceRoot } = timeline;
  const wartetAuf =
    timeline.pendingApprovals?.find((freigabe) => freigabe.requestId === timeline.awaitingRequestId)
      ?.requestKind ?? null;
  const runId = latestRun?.runId ?? null;
  const fehler = latestRun?.status === "failed" || latestRun?.status === "interrupted";
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- the sidebar sits outside the chat's tree and has no other source for the open thread's work log
  useEffect(() => {
    if (threadKey === null) return;
    const dateien = turnDiffSummaries.findLast((summary) => summary.runId === runId)?.files;
    useAblaufStore.getState().melde(
      threadKey,
      ablaufAus({
        entries,
        runId,
        laeuft: isWorking,
        wartet: awaitingUser !== null,
        wartetAuf,
        fehler,
        gesichert:
          dateien?.map((datei) => ({
            pfad: datei.path,
            plus: datei.additions,
            minus: datei.deletions,
          })) ?? null,
        workspaceRoot: workspaceRoot ?? undefined,
        resolve,
      }),
    );
  }, [
    awaitingUser,
    entries,
    fehler,
    isWorking,
    resolve,
    runId,
    threadKey,
    turnDiffSummaries,
    wartetAuf,
    workspaceRoot,
  ]);
}

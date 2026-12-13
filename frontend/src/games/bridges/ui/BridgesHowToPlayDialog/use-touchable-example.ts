import { useCallback, useEffect, useRef, useState } from "react";

import { useReportHowToPlayExampleChange } from "@/components/HowToPlayExamplePanel";
import { useHowToPlayExampleSelection } from "@/components/how-to-play-example-selection";
import {
  type BridgesExampleBoard,
  type BridgesExampleCycle,
  createBridgesExampleBoard,
  cycleBridgesExampleEdge,
  isBridgesExampleChanged,
  isBridgesExampleSolved,
  missBridgesExamplePress,
  selectBridgesExampleIsland,
  showBridgesExampleCandidates,
} from "@/games/bridges/ui/BridgesHowToPlayDialog/example-board";
import type { BridgesHowToPlayExample } from "@/games/bridges/ui/BridgesHowToPlayDialog/figure-boards";
import { BLOCKED_REACTION_MS } from "@/games/bridges/ui/board/flash-blocking-bridges";
import { useBridgesSoundEffects } from "@/games/bridges/ui/use-bridges-sound-effects";
import type { GameProgress } from "@/games/play";

export type BridgesTouchableExample = {
  example: BridgesExampleBoard;
  solved: boolean;
  clearing: boolean;
  blockedReactionEdge: number | null;
  cycleEdge: (cycle: BridgesExampleCycle) => void;
  selectIsland: (island: number | null) => void;
  showCandidates: () => void;
  missPress: () => void;
  completeClearAnimation: () => void;
};

export function useTouchableExample(
  definition: BridgesHowToPlayExample,
): BridgesTouchableExample {
  const [example, setExample] = useState(() =>
    createBridgesExampleBoard(definition),
  );
  const exampleRef = useRef(example);
  const [clearAnimationDone, setClearAnimationDone] = useState(() =>
    isBridgesExampleSolved(example),
  );
  const reportChange = useReportHowToPlayExampleChange();
  const solved = isBridgesExampleSolved(example);
  const clearing = solved && !clearAnimationDone;
  const progress: GameProgress = !solved
    ? "playing"
    : clearing
      ? "clearing"
      : "result";

  useHowToPlayExampleSelection(example.selectedIsland !== null, () =>
    apply(selectBridgesExampleIsland(exampleRef.current, null)),
  );

  useBridgesSoundEffects(
    example.edgeNotice,
    progress,
    example.definition.board,
    example.bridges,
  );

  const [expiredNoticeId, setExpiredNoticeId] = useState<number | null>(null);
  const blockedNotice =
    example.edgeNotice?.change === "blocked" ? example.edgeNotice : null;
  useEffect(() => {
    if (blockedNotice === null) {
      return;
    }
    const timer = window.setTimeout(
      () => setExpiredNoticeId(blockedNotice.id),
      BLOCKED_REACTION_MS,
    );
    return () => window.clearTimeout(timer);
  }, [blockedNotice]);
  const blockedReactionEdge =
    blockedNotice !== null && blockedNotice.id !== expiredNoticeId
      ? blockedNotice.edge
      : null;

  const completeClearAnimation = useCallback(() => {
    setClearAnimationDone(true);
  }, []);

  function apply(next: BridgesExampleBoard): void {
    exampleRef.current = next;
    setExample(next);
  }

  return {
    example,
    solved,
    clearing,
    blockedReactionEdge,
    cycleEdge(cycle) {
      const next = cycleBridgesExampleEdge(exampleRef.current, cycle);
      apply(next);
      reportChange(isBridgesExampleChanged(next));
    },
    selectIsland(island) {
      apply(selectBridgesExampleIsland(exampleRef.current, island));
    },
    showCandidates() {
      apply(showBridgesExampleCandidates(exampleRef.current));
    },
    missPress() {
      apply(missBridgesExamplePress(exampleRef.current));
    },
    completeClearAnimation,
  };
}

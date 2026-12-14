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

/** 最初の姿に戻すときは親が例を作り直すため、definitionは初期化にだけ使う。 */
export function useTouchableExample(
  definition: BridgesHowToPlayExample,
): BridgesTouchableExample {
  const [example, setExample] = useState(() =>
    createBridgesExampleBoard(definition),
  );
  // 盤面は、選んだ島の相手を押すと、選びを解いた知らせと橋を回す手を描き直しを待たずに続けて送る。次の手を今の姿へ当てるため、姿を同時に持つ。
  const exampleRef = useRef(example);
  // 最初から完成した姿の例（ルールのできる形）は、本番の完成した盤面の見た目で静止させ、クリア演出を返さない。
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

  // 本番の盤面は Esc で島の選びを解くので、選んでいる間を遊び方の層に知らせ、層の Esc で選びを解く。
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

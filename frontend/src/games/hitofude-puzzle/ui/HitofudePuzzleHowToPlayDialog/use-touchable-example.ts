import { useCallback, useEffect, useRef, useState } from "react";

import { useReportHowToPlayExampleChange } from "@/components/HowToPlayExamplePanel";
import type {
  HitofudePuzzleBlockedMove,
  HitofudePuzzlePathNotice,
} from "@/games/hitofude-puzzle/play/use-hitofude-puzzle-play";
import type { HitofudePuzzleTraceStep } from "@/games/hitofude-puzzle/puzzle/transitions";
import { BLOCKED_MARK_DURATION_MS } from "@/games/hitofude-puzzle/ui/board/animate-blocked-move";
import {
  createHitofudePuzzleExampleBoard,
  findHitofudePuzzleExampleBlockedMarkCell,
  followHitofudePuzzleExampleBlockedMove,
  getHitofudePuzzleExamplePath,
  getHitofudePuzzleExampleStatus,
  type HitofudePuzzleExampleBoard,
  isHitofudePuzzleExampleChanged,
  pressHitofudePuzzleExampleCell,
  releaseHitofudePuzzleExample,
  traceHitofudePuzzleExample,
} from "@/games/hitofude-puzzle/ui/HitofudePuzzleHowToPlayDialog/example-board";
import type { HitofudePuzzleHowToPlayExample } from "@/games/hitofude-puzzle/ui/HitofudePuzzleHowToPlayDialog/figure-boards";
import { useHitofudePuzzleSoundEffects } from "@/games/hitofude-puzzle/ui/use-hitofude-puzzle-sound-effects";
import type { GameProgress } from "@/games/play";

export type HitofudePuzzleTouchableExample = {
  example: HitofudePuzzleExampleBoard;
  isDeadEnd: boolean;
  solved: boolean;
  clearing: boolean;
  blockedMove: HitofudePuzzleBlockedMove | null;
  blockedMarkCell: number | null;
  beginStroke: (cell: number) => void;
  traceStroke: (step: HitofudePuzzleTraceStep) => void;
  endStroke: () => void;
  completeClearAnimation: () => void;
};

function toPathNotice(
  example: HitofudePuzzleExampleBoard,
  id: number,
): HitofudePuzzlePathNotice | null {
  const move = example.lastMove;
  if (move === null) {
    return null;
  }
  return move.change === "blocked"
    ? { id, change: "blocked", cell: move.cell, reason: move.reason }
    : { id, change: move.change, head: move.head };
}

export function useTouchableExample(
  definition: HitofudePuzzleHowToPlayExample,
): HitofudePuzzleTouchableExample {
  const [example, setExample] = useState(() =>
    createHitofudePuzzleExampleBoard(definition),
  );
  // 1回のなぞりで指が何マスも移ると、描き直しを待たずに続けて手を受ける。次の手を今の姿へ当てるため、姿を同時に持つ。
  const exampleRef = useRef(example);
  const moveIdRef = useRef(0);
  const [moveId, setMoveId] = useState(0);
  const [blockedMove, setBlockedMove] =
    useState<HitofudePuzzleBlockedMove | null>(null);
  const [clearAnimationDone, setClearAnimationDone] = useState(
    () => getHitofudePuzzleExampleStatus(example).solved,
  );
  const reportChange = useReportHowToPlayExampleChange();
  const { isDeadEnd, solved } = getHitofudePuzzleExampleStatus(example);
  const clearing = solved && !clearAnimationDone;
  const progress: GameProgress = !solved
    ? "playing"
    : clearing
      ? "clearing"
      : "result";

  useHitofudePuzzleSoundEffects(
    toPathNotice(example, moveId),
    progress,
    getHitofudePuzzleExamplePath(example).length,
  );

  function apply(next: HitofudePuzzleExampleBoard): void {
    const move = next.lastMove;
    const moved = move !== exampleRef.current.lastMove;
    exampleRef.current = next;
    setExample(next);
    if (!moved) {
      return;
    }
    moveIdRef.current += 1;
    const id = moveIdRef.current;
    setMoveId(id);
    // 1回のなぞりで続けて手を受けるので、描き直しを待たずに、前の手が渡した阻まれた手から求める。
    setBlockedMove((current) =>
      followHitofudePuzzleExampleBlockedMove(current, move, id),
    );
    reportChange(isHitofudePuzzleExampleChanged(next));
  }

  const completeClearAnimation = useCallback(() => {
    setClearAnimationDone(true);
  }, []);

  const [expiredBlockedMoveId, setExpiredBlockedMoveId] = useState<
    number | null
  >(null);
  useEffect(() => {
    if (blockedMove === null) {
      return;
    }
    const timer = window.setTimeout(
      () => setExpiredBlockedMoveId(blockedMove.id),
      BLOCKED_MARK_DURATION_MS,
    );
    return () => window.clearTimeout(timer);
  }, [blockedMove]);
  const blockedMarkCell = findHitofudePuzzleExampleBlockedMarkCell(
    example,
    blockedMove,
    expiredBlockedMoveId,
  );

  return {
    example,
    isDeadEnd,
    solved,
    clearing,
    blockedMove,
    blockedMarkCell,
    beginStroke(cell) {
      apply(pressHitofudePuzzleExampleCell(exampleRef.current, cell));
    },
    traceStroke(step) {
      apply(traceHitofudePuzzleExample(exampleRef.current, step));
    },
    endStroke() {
      apply(releaseHitofudePuzzleExample(exampleRef.current));
    },
    completeClearAnimation,
  };
}

import { useEffect, useMemo, useState } from "react";

import {
  isInitialPackingPuzzleState,
  type PackingPuzzleBoard,
  type PackingPuzzleState,
} from "@/games/packing-puzzle/puzzle/board";
import { countPackingPuzzleOrientations } from "@/games/packing-puzzle/puzzle/shape";
import { listTrayOrder } from "@/games/packing-puzzle/ui/board/board-geometry";

type TurnHintPhase = "waiting" | "nudging" | "done";

const NUDGE_DELAY_MS = 5000;

type TurnHintOptions = {
  board: PackingPuzzleBoard;
  puzzleState: PackingPuzzleState;
  enabled: boolean;
  /** 押しているか運んでいる間。 */
  touching: boolean;
};

/**
 * ピースが回ることを伝えるために、回りかけさせるピースの番号を返す。
 * 始めの並びのまま手が止まっているときだけ、1つを選ぶ。触ったら、その問題ではもう動かさない。
 */
export function useTurnHint({
  board,
  puzzleState,
  enabled,
  touching,
}: TurnHintOptions): number | null {
  const untouched =
    enabled && !touching && isInitialPackingPuzzleState(puzzleState);
  const [current, setCurrent] = useState<{
    board: PackingPuzzleBoard;
    phase: TurnHintPhase;
  }>({ board, phase: "waiting" });
  let { phase } = current;
  if (current.board !== board) {
    phase = "waiting";
  }
  if (!untouched) {
    phase = "done";
  }
  if (current.board !== board || current.phase !== phase) {
    setCurrent({ board, phase });
  }

  useEffect(() => {
    if (phase !== "waiting") {
      return;
    }
    const timer = window.setTimeout(
      () => setCurrent({ board, phase: "nudging" }),
      NUDGE_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [board, phase]);

  const nudgeablePieceIndex = useMemo(
    () =>
      listTrayOrder(board.pieces).find(
        (pieceIndex) =>
          countPackingPuzzleOrientations(board.pieces[pieceIndex]!) > 1,
      ) ?? null,
    [board],
  );
  return phase === "nudging" ? nudgeablePieceIndex : null;
}

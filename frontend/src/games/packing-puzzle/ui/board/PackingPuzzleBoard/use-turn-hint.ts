import { useEffect, useMemo, useState } from "react";

import {
  isInitialPackingPuzzleState,
  type PackingPuzzleBoard,
  type PackingPuzzleState,
} from "@/games/packing-puzzle/puzzle/board";
import { countPackingPuzzleOrientations } from "@/games/packing-puzzle/puzzle/shape";
import { listTrayOrder } from "@/games/packing-puzzle/ui/board/board-geometry";

/** `arrival` は手元へ回りながら収まる動きで、`order` はその順番。`nudge` は1つだけが回りかけて戻る動き。 */
export type PieceTurnHint =
  | { type: "arrival"; order: number }
  | { type: "nudge" };

type TurnHintPhase = "arrival" | "nudge" | "done";

const NUDGE_DELAY_MS = 5000;

type TurnHintOptions = {
  board: PackingPuzzleBoard;
  puzzleState: PackingPuzzleState;
  enabled: boolean;
  /** 押しているか運んでいる間。 */
  touching: boolean;
};

/**
 * ピースが回ることを、問題を開いたときの動きで伝える。
 * 始めの並びのまま手が止まっていれば、1つを回りかけさせる。触ったら、その問題ではもう動かさない。
 */
export function useTurnHint({
  board,
  puzzleState,
  enabled,
  touching,
}: TurnHintOptions): (pieceIndex: number) => PieceTurnHint | null {
  const untouched =
    enabled && !touching && isInitialPackingPuzzleState(puzzleState);
  const [current, setCurrent] = useState<{
    board: PackingPuzzleBoard;
    phase: TurnHintPhase;
  }>({ board, phase: "arrival" });
  let { phase } = current;
  if (current.board !== board) {
    phase = "arrival";
  }
  if (!untouched) {
    phase = "done";
  }
  if (current.board !== board || current.phase !== phase) {
    setCurrent({ board, phase });
  }

  useEffect(() => {
    if (phase !== "arrival") {
      return;
    }
    const timer = window.setTimeout(
      () => setCurrent({ board, phase: "nudge" }),
      NUDGE_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [board, phase]);

  const order = useMemo(() => listTrayOrder(board.pieces), [board]);
  const nudgedPieceIndex = order.find(
    (pieceIndex) =>
      countPackingPuzzleOrientations(board.pieces[pieceIndex]!) > 1,
  );

  return function getTurnHint(pieceIndex) {
    if (phase === "arrival") {
      return { type: "arrival", order: order.indexOf(pieceIndex) };
    }
    return phase === "nudge" && pieceIndex === nudgedPieceIndex
      ? { type: "nudge" }
      : null;
  };
}

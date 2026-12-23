import {
  describePackingPuzzleOperation,
  type PackingPuzzleAction,
  type PackingPuzzleOperation,
} from "@/games/packing-puzzle/play/operation";
import {
  isPackingPuzzleOpenCell,
  listPackingPuzzleOpenCells,
  type PackingPuzzleState,
} from "@/games/packing-puzzle/puzzle/board";
import {
  canPlacePackingPuzzlePiece,
  isPackingPuzzleSolved,
  listPackingPuzzleBlockedCells,
} from "@/games/packing-puzzle/puzzle/rules";
import {
  countPackingPuzzleOrientations,
  type PackingPuzzleCell,
  rotatePackingPuzzleShape,
} from "@/games/packing-puzzle/puzzle/shape";
import {
  dropPackingPuzzlePiece,
  tapPackingPuzzlePiece,
} from "@/games/packing-puzzle/puzzle/transitions";
import type { PackingPuzzleHowToPlayExample } from "@/games/packing-puzzle/ui/PackingPuzzleHowToPlayDialog/figure-boards";

/** `handStep` は、次に手がかりで示す手の番号。手がかりを出さない間は `null`。 */
export type PackingPuzzleExampleBoard = {
  puzzleState: PackingPuzzleState;
  handStep: number | null;
  operation: PackingPuzzleOperation | null;
};

/**
 * 例の下の判定。
 * - `allowed` / `disallowed`: 例が見せる手ができるか。
 * - `done`: その手を打ち終えた。
 */
export type PackingPuzzleExampleAnswer = {
  verdict: "allowed" | "disallowed" | "done";
  reason?: string;
};

export function createPackingPuzzleExampleBoard({
  state,
}: PackingPuzzleHowToPlayExample): PackingPuzzleExampleBoard {
  return { puzzleState: state, handStep: 0, operation: null };
}

function isSamePosition(
  first: PackingPuzzleCell | null,
  second: PackingPuzzleCell | null,
): boolean {
  return first?.row === second?.row && first?.column === second?.column;
}

export function hasPackingPuzzleExampleChanged(
  { puzzleState }: PackingPuzzleExampleBoard,
  { state }: PackingPuzzleHowToPlayExample,
): boolean {
  return puzzleState.some(
    ({ rotation, position }, pieceIndex) =>
      rotation !== state[pieceIndex]!.rotation ||
      !isSamePosition(position, state[pieceIndex]!.position),
  );
}

function isSameAction(
  first: PackingPuzzleAction,
  second: PackingPuzzleAction,
): boolean {
  return (
    first.pieceIndex === second.pieceIndex &&
    (first.type === "drop"
      ? second.type === "drop" &&
        isSamePosition(first.position, second.position)
      : second.type === "tap")
  );
}

/** 知らせることの無い操作（同じ所で離すなど）なら、渡した盤面をそのまま返す。 */
export function actOnPackingPuzzleExample(
  current: PackingPuzzleExampleBoard,
  example: PackingPuzzleHowToPlayExample,
  action: PackingPuzzleAction,
): PackingPuzzleExampleBoard {
  const { board, hand } = example;
  const { puzzleState, handStep, operation } = current;
  const next =
    action.type === "tap"
      ? tapPackingPuzzlePiece(board, puzzleState, action.pieceIndex)
      : dropPackingPuzzlePiece(
          board,
          puzzleState,
          action.pieceIndex,
          action.position,
        );
  const detail = describePackingPuzzleOperation(board, puzzleState, action);
  if (next === puzzleState && detail === null) {
    return current;
  }
  const moved: PackingPuzzleExampleBoard = {
    puzzleState: next,
    handStep: null,
    operation:
      detail === null ? operation : { ...detail, id: (operation?.id ?? 0) + 1 },
  };
  if (detail?.type === "rejected") {
    return moved;
  }
  if (!hasPackingPuzzleExampleChanged(moved, example)) {
    return { ...moved, handStep: 0 };
  }
  const expected = handStep === null ? undefined : hand[handStep];
  return expected !== undefined && isSameAction(expected, action)
    ? { ...moved, handStep: handStep! + 1 }
    : moved;
}

export function getPackingPuzzleExampleHint(
  { handStep }: PackingPuzzleExampleBoard,
  { hand }: PackingPuzzleHowToPlayExample,
): PackingPuzzleAction | null {
  return handStep === null ? null : (hand[handStep] ?? null);
}

export function isPackingPuzzleExampleSolved(
  { puzzleState }: PackingPuzzleExampleBoard,
  { board }: PackingPuzzleHowToPlayExample,
): boolean {
  return isPackingPuzzleSolved(board, puzzleState);
}

function describeBlockedReason(
  { board }: PackingPuzzleHowToPlayExample,
  puzzleState: PackingPuzzleState,
  pieceIndex: number,
  position: PackingPuzzleCell,
): string {
  const { frame } = board;
  const blocked = listPackingPuzzleBlockedCells(
    board,
    puzzleState,
    pieceIndex,
    position,
  );
  if (
    blocked.some(
      ({ row, column }) =>
        row < 0 ||
        row >= frame.rowCount ||
        column < 0 ||
        column >= frame.columnCount,
    )
  ) {
    return "枠からはみ出す";
  }
  return blocked.some((cell) => !isPackingPuzzleOpenCell(frame, cell))
    ? "チョコに重なる"
    : "ピースに重なる";
}

/** 例が見せる手でピースを置けるか。置いた後と、置けなかった後は、その結果を言う。 */
export function judgePackingPuzzlePlacement(
  { puzzleState, operation }: PackingPuzzleExampleBoard,
  example: PackingPuzzleHowToPlayExample,
): PackingPuzzleExampleAnswer {
  if (operation?.type === "rejected") {
    return {
      verdict: "disallowed",
      reason: describeBlockedReason(
        example,
        puzzleState,
        operation.pieceIndex,
        operation.position,
      ),
    };
  }
  if (puzzleState.every(({ position }) => position !== null)) {
    return { verdict: "done" };
  }
  const shown = example.hand.find(({ type }) => type === "drop");
  if (shown?.type !== "drop" || shown.position === null) {
    throw new Error("Packing puzzle placement example must show a drop");
  }
  const { pieceIndex, position } = shown;
  return canPlacePackingPuzzlePiece(
    example.board,
    puzzleState,
    pieceIndex,
    position,
  )
    ? { verdict: "allowed" }
    : {
        verdict: "disallowed",
        reason: describeBlockedReason(
          example,
          puzzleState,
          pieceIndex,
          position,
        ),
      };
}

/** 1個のピースが、回すだけで空いた所の全部に合うか。 */
export function judgePackingPuzzleTurn(
  { puzzleState }: PackingPuzzleExampleBoard,
  { board }: PackingPuzzleHowToPlayExample,
): PackingPuzzleExampleAnswer {
  if (isPackingPuzzleSolved(board, puzzleState)) {
    return { verdict: "done" };
  }
  const piece = board.pieces[0]!;
  const openCells = listPackingPuzzleOpenCells(board.frame);
  const gapKey = openCells.map(({ row, column }) => `${row},${column}`).join();
  const top = Math.min(...openCells.map(({ row }) => row));
  const left = Math.min(...openCells.map(({ column }) => column));
  const fits = Array.from(
    { length: countPackingPuzzleOrientations(piece) },
    (_, quarterTurns) => rotatePackingPuzzleShape(piece, quarterTurns),
  ).some(
    ({ cells }) =>
      cells.map(({ row, column }) => `${row + top},${column + left}`).join() ===
      gapKey,
  );
  return { verdict: fits ? "allowed" : "disallowed" };
}

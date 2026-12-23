import {
  describePackingPuzzleOperation,
  type PackingPuzzleAction,
  type PackingPuzzleOperation,
} from "@/games/packing-puzzle/play/operation";
import type { PackingPuzzleState } from "@/games/packing-puzzle/puzzle/board";
import {
  canPlacePackingPuzzlePiece,
  findPackingPuzzleObstacle,
  isPackingPuzzleSolved,
  type PackingPuzzleObstacle,
} from "@/games/packing-puzzle/puzzle/rules";
import {
  countPackingPuzzleOrientations,
  type PackingPuzzleCell,
} from "@/games/packing-puzzle/puzzle/shape";
import {
  dropPackingPuzzlePiece,
  tapPackingPuzzlePiece,
} from "@/games/packing-puzzle/puzzle/transitions";
import type { PackingPuzzleHowToPlayExample } from "@/games/packing-puzzle/ui/PackingPuzzleHowToPlayDialog/figure-boards";

/**
 * `handStep` は、次に手がかりで示す手の番号。手がかりを出さない間は `null`。
 * `operationCount` は、知らせに付ける番号をくり返さないために数える。
 */
export type PackingPuzzleExampleBoard = {
  puzzleState: PackingPuzzleState;
  handStep: number | null;
  operation: PackingPuzzleOperation | null;
  operationCount: number;
};

/** `allowed` / `disallowed` はピースが入るか。`done` は入れ終えた。 */
export type PackingPuzzleExampleAnswer = "allowed" | "disallowed" | "done";

export function createPackingPuzzleExampleBoard({
  state,
}: PackingPuzzleHowToPlayExample): PackingPuzzleExampleBoard {
  return {
    puzzleState: state,
    handStep: 0,
    operation: null,
    operationCount: 0,
  };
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
  const { puzzleState, handStep, operation, operationCount } = current;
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
      detail === null ? operation : { ...detail, id: operationCount + 1 },
    operationCount: detail === null ? operationCount : operationCount + 1,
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

/** 弾かれた後にピースをつかみ直したら、弾かれた知らせを片付け、始めの形のままならまた手がかりを出す。 */
export function resumePackingPuzzleExample(
  current: PackingPuzzleExampleBoard,
  example: PackingPuzzleHowToPlayExample,
): PackingPuzzleExampleBoard {
  return current.operation?.type !== "rejected"
    ? current
    : {
        ...current,
        operation: null,
        handStep: hasPackingPuzzleExampleChanged(current, example) ? null : 0,
      };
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

const obstacleReasons: Record<PackingPuzzleObstacle, string> = {
  outside: "枠からはみ出す",
  "closed-cell": "丸いクッキーに重なる",
  piece: "ピースに重なる",
};

/** 置けない所で離した直後に、置くのを妨げた物のわけ。 */
export function describePackingPuzzleExampleRejection(
  { puzzleState, operation }: PackingPuzzleExampleBoard,
  { board }: PackingPuzzleHowToPlayExample,
): string | undefined {
  if (operation?.type !== "rejected") {
    return undefined;
  }
  const { pieceIndex, position } = operation;
  const obstacle = findPackingPuzzleObstacle(
    board,
    puzzleState,
    pieceIndex,
    position,
  );
  return obstacle === null ? undefined : obstacleReasons[obstacle];
}

/** 手元の1個のピースが、どれかの向きでどこかに入るか。すき間がそのピースと同じ広さなら、回すと合うかと同じ答えになる。 */
export function judgePackingPuzzlePiece(
  { puzzleState }: PackingPuzzleExampleBoard,
  { board }: PackingPuzzleHowToPlayExample,
): PackingPuzzleExampleAnswer {
  if (puzzleState[0]!.position !== null) {
    return "done";
  }
  const { rowCount, columnCount } = board.frame;
  const fits = Array.from(
    { length: countPackingPuzzleOrientations(board.pieces[0]!) },
    (_, rotation) => [{ rotation, position: null }],
  ).some((turned) =>
    Array.from({ length: rowCount * columnCount }, (_, index) => ({
      row: Math.floor(index / columnCount),
      column: index % columnCount,
    })).some((position) =>
      canPlacePackingPuzzlePiece(board, turned, 0, position),
    ),
  );
  return fits ? "allowed" : "disallowed";
}

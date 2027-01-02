import {
  describeTangramOperation,
  type TangramOperation,
} from "@/games/tangram/play/operation";
import type { TangramState } from "@/games/tangram/puzzle/board";
import type { TangramObstacle } from "@/games/tangram/puzzle/covered-area";
import { isTangramSolved } from "@/games/tangram/puzzle/rules";
import {
  performTangramAction,
  type TangramAction,
} from "@/games/tangram/puzzle/transitions";
import type { TangramHowToPlayExample } from "@/games/tangram/ui/TangramHowToPlayDialog/figure-boards";

/** `operationCount` は、知らせに付ける番号をくり返さないために数える。 */
export type TangramExampleBoard = {
  puzzleState: TangramState;
  operation: TangramOperation | null;
  operationCount: number;
};

export function createTangramExampleBoard({
  state,
}: Pick<TangramHowToPlayExample, "state">): TangramExampleBoard {
  return { puzzleState: state, operation: null, operationCount: 0 };
}

/** 知らせることの無い操作（同じ所で離すなど）と、手元に置き場所の無いピースを手元へ戻す操作では、渡した盤面をそのまま返す。 */
export function actOnTangramExample(
  current: TangramExampleBoard,
  example: Pick<TangramHowToPlayExample, "board" | "handPieces">,
  action: TangramAction,
): TangramExampleBoard {
  const { puzzleState, operationCount } = current;
  const next = performTangramAction(example.board, puzzleState, action);
  const detail = describeTangramOperation(example.board, puzzleState, action);
  if (
    detail === null ||
    (next[action.pieceIndex]!.position === null &&
      !example.handPieces.includes(action.pieceIndex))
  ) {
    return current;
  }
  return {
    puzzleState: next,
    operation: { ...detail, id: operationCount + 1 },
    operationCount: operationCount + 1,
  };
}

export function hasTangramExampleChanged(
  { puzzleState }: TangramExampleBoard,
  { state }: TangramHowToPlayExample,
): boolean {
  return JSON.stringify(puzzleState) !== JSON.stringify(state);
}

export function isTangramExampleSolved(
  { puzzleState }: TangramExampleBoard,
  { board }: TangramHowToPlayExample,
): boolean {
  return isTangramSolved(board, puzzleState);
}

const obstacleReasons: Record<TangramObstacle, string> = {
  outside: "影からはみ出す",
  piece: "ピースに重なる",
  "no-corner": "近くに合わせる角が無い",
};

/** 置けない所で離した直後に、置くのを妨げた物のわけ。 */
export function describeTangramExampleRejection({
  operation,
}: TangramExampleBoard): string | undefined {
  return operation?.type === "rejected"
    ? obstacleReasons[operation.obstacle]
    : undefined;
}

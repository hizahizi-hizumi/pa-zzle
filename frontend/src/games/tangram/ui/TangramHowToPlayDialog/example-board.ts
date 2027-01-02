import {
  describeTangramOperation,
  type TangramOperation,
} from "@/games/tangram/play/operation";
import {
  getTangramPieceShape,
  listOtherPlacedTangramPolygons,
  type TangramState,
} from "@/games/tangram/puzzle/board";
import type { TangramObstacle } from "@/games/tangram/puzzle/covered-area";
import { subtractPoints } from "@/games/tangram/puzzle/geometry";
import {
  countTangramTurns,
  tangramPieces,
  turnTangramOrientation,
} from "@/games/tangram/puzzle/pieces";
import {
  canPlaceTangramPiece,
  isTangramSolved,
} from "@/games/tangram/puzzle/rules";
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

/** `allowed` / `disallowed` はピースが入るか。`done` は入れ終えた。 */
export type TangramExampleAnswer = "allowed" | "disallowed" | "done";

export function createTangramExampleBoard({
  state,
}: Pick<TangramHowToPlayExample, "state">): TangramExampleBoard {
  return { puzzleState: state, operation: null, operationCount: 0 };
}

/** 知らせることの無い操作（同じ所で離すなど）では、渡した盤面をそのまま返す。 */
export function actOnTangramExample(
  current: TangramExampleBoard,
  { board }: Pick<TangramHowToPlayExample, "board">,
  action: TangramAction,
): TangramExampleBoard {
  const { puzzleState, operationCount } = current;
  const detail = describeTangramOperation(board, puzzleState, action);
  return detail === null
    ? current
    : {
        puzzleState: performTangramAction(board, puzzleState, action),
        operation: { ...detail, id: operationCount + 1 },
        operationCount: operationCount + 1,
      };
}

/** 弾かれた後にピースをつかみ直したら、弾かれた知らせを片付ける。 */
export function resumeTangramExample(
  current: TangramExampleBoard,
): TangramExampleBoard {
  return current.operation?.type === "rejected"
    ? { ...current, operation: null }
    : current;
}

export function hasTangramExampleChanged(
  { puzzleState }: TangramExampleBoard,
  { state }: TangramHowToPlayExample,
): boolean {
  return JSON.stringify(puzzleState) !== JSON.stringify(state);
}

/** 手がかりで示す手。始めの形のままで、弾かれた直後でもない間だけ示す。 */
export function getTangramExampleHint(
  current: TangramExampleBoard,
  example: TangramHowToPlayExample,
): TangramAction | null {
  return hasTangramExampleChanged(current, example) ||
    current.operation?.type === "rejected"
    ? null
    : example.action;
}

export function isTangramExampleSolved(
  { puzzleState }: TangramExampleBoard,
  { board }: TangramHowToPlayExample,
): boolean {
  return isTangramSolved(board, puzzleState);
}

export const tangramObstacleReasons: Record<TangramObstacle, string> = {
  outside: "影からはみ出す",
  piece: "ピースに重なる",
};

/** 置けない所で離した直後に、置くのを妨げた物のわけ。 */
export function describeTangramExampleRejection({
  operation,
}: TangramExampleBoard): string | undefined {
  return operation?.type === "rejected"
    ? tangramObstacleReasons[operation.obstacle]
    : undefined;
}

/** 例で運ぶピースが、どれかの向きで、影か置いてあるピースの角に合わせて入るか。 */
export function judgeTangramPiece(
  { puzzleState }: TangramExampleBoard,
  { board, action: { pieceIndex } }: TangramHowToPlayExample,
): TangramExampleAnswer {
  if (puzzleState[pieceIndex]!.position !== null) {
    return "done";
  }
  const kind = tangramPieces[pieceIndex]!;
  const targets = [
    ...board.outline,
    ...listOtherPlacedTangramPolygons(puzzleState, pieceIndex).flat(),
  ];
  let turned = puzzleState;
  for (let count = 0; count < countTangramTurns(kind); count += 1) {
    const shape = getTangramPieceShape(turned, pieceIndex);
    if (
      targets.some((target) =>
        shape.some((corner) =>
          canPlaceTangramPiece(
            board,
            turned,
            pieceIndex,
            subtractPoints(target, corner),
          ),
        ),
      )
    ) {
      return "allowed";
    }
    turned = turned.with(pieceIndex, {
      ...turnTangramOrientation(kind, turned[pieceIndex]!),
      position: null,
    });
  }
  return "disallowed";
}

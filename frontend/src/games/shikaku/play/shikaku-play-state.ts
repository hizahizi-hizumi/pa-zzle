import type { GameProgress } from "@/games/play";
import type { PlayStateCodec } from "@/games/play-state-persistence";
import type {
  ShikakuProblemIdentity,
  ShikakuSolveWorkload,
} from "@/games/shikaku/problem/problem";
import type {
  ShikakuBoard,
  ShikakuRectangle,
} from "@/games/shikaku/puzzle/board";
import {
  type ShikakuDrawnRectangle,
  shikakuRoomKinds,
} from "@/games/shikaku/puzzle/rooms";
import { drawShikakuRectangles } from "@/games/shikaku/puzzle/transitions";
import type { ShikakuSession } from "@/games/shikaku/session/session";
import { isNonNegativeInteger, isRecordObject } from "@/lib/type-guards";

/**
 * 効果音と読み上げを操作ごとに流すため、`id` は操作ごとに増やす。
 * `rectangle` は、引いた四角か消した四角。盤面をまとめて変える操作では `null`。
 */
export type ShikakuOperation = {
  id: number;
  type: "drawn" | "removed" | "undone" | "restarted";
  rectangle: ShikakuDrawnRectangle | null;
};

export type ShikakuPlayState = {
  problemIdentity: ShikakuProblemIdentity;
  workload: ShikakuSolveWorkload;
  session: ShikakuSession;
  progress: GameProgress;
  operation: ShikakuOperation | null;
};

function isRectangle(value: unknown): value is ShikakuRectangle {
  return (
    isRecordObject(value) &&
    [value.top, value.left, value.height, value.width].every(
      isNonNegativeInteger,
    )
  );
}

function isDrawnRectangle(
  rectangle: ShikakuRectangle,
): rectangle is ShikakuDrawnRectangle {
  return (
    "roomKind" in rectangle &&
    [null, ...shikakuRoomKinds].some((kind) => kind === rectangle.roomKind)
  );
}

/** 部屋の種類を持たない版や、別の種類を持つ版で保存した盤面は、四角の場所だけを読み、部屋の種類を決め直す。 */
function readRectangles(
  board: ShikakuBoard,
  value: unknown,
): readonly ShikakuDrawnRectangle[] | null {
  if (!Array.isArray(value) || !value.every(isRectangle)) {
    return null;
  }
  return value.every(isDrawnRectangle)
    ? value
    : drawShikakuRectangles(board, value);
}

/** 操作の知らせはその操作のときだけ音が受けるので、戻した挑戦には持ち込まない。 */
export const shikakuPlayStateCodec: PlayStateCodec<ShikakuPlayState> = {
  serialize: (state) => state,
  deserialize(value, initial) {
    if (
      !isRecordObject(value) ||
      !isRecordObject(value.session) ||
      !Array.isArray(value.session.history)
    ) {
      return null;
    }
    const { board } = initial.session.problem;
    const puzzleState = readRectangles(board, value.session.puzzleState);
    const history = value.session.history.map((rectangles) =>
      readRectangles(board, rectangles),
    );
    if (
      puzzleState === null ||
      !history.every((rectangles) => rectangles !== null)
    ) {
      return null;
    }
    const stored = value as ShikakuPlayState;
    return {
      ...stored,
      session: { ...stored.session, puzzleState, history },
      operation: null,
    };
  },
};

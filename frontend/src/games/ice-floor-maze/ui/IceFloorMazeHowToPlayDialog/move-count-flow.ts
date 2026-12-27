import {
  type IceFloorMazeBoard,
  parseIceFloorMazeBoard,
} from "@/games/ice-floor-maze/puzzle/board";
import type { IceFloorMazeDirection } from "@/games/ice-floor-maze/puzzle/rules";
import type { IceFloorMazeState } from "@/games/ice-floor-maze/puzzle/state";
import {
  createIceFloorMazeSession,
  type IceFloorMazeSession,
  slideIceFloorMazeSessionPiece,
  undoIceFloorMazeSession,
} from "@/games/ice-floor-maze/session/session";

export type IceFloorMazeMoveCountStep =
  | { kind: "slide"; direction: IceFloorMazeDirection }
  | { kind: "undo" };

type IceFloorMazeMoveCountFrame = {
  state: IceFloorMazeState;
  trail: { direction: IceFloorMazeDirection; from: number } | null;
};

export type IceFloorMazeMoveCountFlow = {
  steps: readonly IceFloorMazeMoveCountStep[];
  frames: readonly IceFloorMazeMoveCountFrame[];
  moveCount: number;
};

export const moveCountFlowBoard: IceFloorMazeBoard = parseIceFloorMazeBoard([
  "...",
  "...",
  "...",
]);

// ゴールは本番の問題型に必須だが、手数の数え方の図には描かない。
const flowProblem = { board: moveCountFlowBoard, start: 2, goal: 6 };

function createMoveCountFlow(
  steps: readonly IceFloorMazeMoveCountStep[],
): IceFloorMazeMoveCountFlow {
  let session: IceFloorMazeSession = createIceFloorMazeSession(flowProblem, 0);
  const frames: IceFloorMazeMoveCountFrame[] = [
    { state: session.puzzleState, trail: null },
  ];
  for (const step of steps) {
    if (step.kind === "undo") {
      session = undoIceFloorMazeSession(session);
      frames.push({ state: session.puzzleState, trail: null });
      continue;
    }
    const attempt = slideIceFloorMazeSessionPiece(session, step.direction, 0);
    session = attempt.session;
    frames.push({
      state: session.puzzleState,
      trail:
        attempt.outcome === "slid"
          ? { direction: attempt.slide.direction, from: attempt.slide.from }
          : null,
    });
  }
  return { steps, frames, moveCount: session.moveCount };
}

export const moveCountFlows = {
  undo: createMoveCountFlow([
    { kind: "slide", direction: "left" },
    { kind: "undo" },
  ]),
  blocked: createMoveCountFlow([{ kind: "slide", direction: "right" }]),
} as const;

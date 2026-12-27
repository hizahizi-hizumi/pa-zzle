import type { IceFloorMazeBoard } from "@/games/ice-floor-maze/puzzle/board";
import {
  applyIceFloorMazeSlide,
  doesIceFloorMazeSlideChangeElements,
  type IceFloorMazeDirection,
  iceFloorMazeDirections,
  slideIceFloorMazePiece,
} from "@/games/ice-floor-maze/puzzle/rules";
import type { IceFloorMazeState } from "@/games/ice-floor-maze/puzzle/state";

/** 研究用の生成 v4 の試遊候補は最大3,173状態だったため、v4 と同じ打ち切り値を採る。 */
export const ICE_FLOOR_MAZE_STATE_LIMIT = 20_000;

export type IceFloorMazeStateMove = {
  direction: IceFloorMazeDirection;
  toStateIndex: number;
};

export type IceFloorMazeStateGraph = {
  states: readonly IceFloorMazeState[];
  moveCounts: readonly number[];
  moves: readonly (readonly IceFloorMazeStateMove[])[];
};

type IceFloorMazeStateExploration = {
  goal?: number;
  limit?: number;
};

function describeLayout({ cells, blocks }: IceFloorMazeState): string {
  return `${cells.join(",")}|${blocks.join(",")}`;
}

export function exploreIceFloorMazeStates(
  board: IceFloorMazeBoard,
  origin: IceFloorMazeState,
  {
    goal,
    limit = ICE_FLOOR_MAZE_STATE_LIMIT,
  }: IceFloorMazeStateExploration = {},
): IceFloorMazeStateGraph | null {
  const cellCount = board.cells.length;
  const states = [origin];
  const layouts = [0];
  const layoutByKey = new Map([[describeLayout(origin), 0]]);
  const moveCounts = [0];
  const moves: IceFloorMazeStateMove[][] = [];
  const indexByKey = new Map([[origin.position, 0]]);

  for (let order = 0; order < states.length; order += 1) {
    const state = states[order]!;
    const stateMoves: IceFloorMazeStateMove[] = [];
    moves.push(stateMoves);
    if (state.position === goal) {
      continue;
    }

    for (const direction of iceFloorMazeDirections) {
      const slide = slideIceFloorMazePiece(board, state, direction);
      if (slide.status === "blocked") {
        continue;
      }

      // 要素が変わらない滑りでは配置キーを作り直す必要がない。
      const changes = doesIceFloorMazeSlideChangeElements(slide);
      const next = changes ? applyIceFloorMazeSlide(state, slide) : null;
      let layout = layouts[order]!;
      if (next) {
        const layoutKey = describeLayout(next);
        layout = layoutByKey.get(layoutKey) ?? layoutByKey.size;
        layoutByKey.set(layoutKey, layout);
      }
      const key = layout * cellCount + slide.to;
      let toStateIndex = indexByKey.get(key);
      if (toStateIndex === undefined) {
        toStateIndex = states.length;
        if (toStateIndex >= limit) {
          return null;
        }
        indexByKey.set(key, toStateIndex);
        states.push(next ?? applyIceFloorMazeSlide(state, slide));
        layouts.push(layout);
        moveCounts.push(moveCounts[order]! + 1);
      }
      stateMoves.push({ direction, toStateIndex });
    }
  }

  return { states, moveCounts, moves };
}

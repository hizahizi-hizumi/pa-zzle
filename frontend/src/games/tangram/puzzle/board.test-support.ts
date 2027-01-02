import type { TangramSetup, TangramState } from "@/games/tangram/puzzle/board";
import {
  parseTangramOutline,
  parseTangramState,
} from "@/games/tangram/puzzle/notation";

type SolvedBoard = { board: TangramSetup; solution: TangramState };

function parseSolvedBoard(outline: string, solution: string): SolvedBoard {
  const state = parseTangramState(solution);
  return {
    board: {
      outline: parseTangramOutline(outline),
      initialOrientations: state.map(({ turn, flipped }) => ({
        turn,
        flipped,
      })),
    },
    solution: state,
  };
}

/** 影と、7枚で埋めた置き方の一例。`initialOrientations` は、埋めた向きにそろえてある。 */
export const solvedBoards = {
  cat: parseSolvedBoard(
    "0,0 1,1 2,0 2,2 1,3 2,4 4,4 5,3 5,5 4,6 0,6",
    "3@2,4 1@2,4 1@4,4 3f@4,6 1@1,1 3@1,1 7@1,1",
  ),
  bat: parseSolvedBoard(
    "0,0 2,0 3,1 4,0 5,1 6,0 8,0 7,1 7,3 6,2 4,4 2,2 1,3 1,1",
    "1@4,0 5@4,4 7@1,1 1f@3,1 1@6,0 5@7,1 7@6,2",
  ),
  moth: parseSolvedBoard(
    "0,0 2,0 3,1 4,0 6,0 5,1 5,5 3,3 1,5 1,1",
    "7@3,3 3@3,3 7@4,0 1f@3,1 1@3,1 5@2,2 7@3,1",
  ),
  square: parseSolvedBoard(
    "0,0 4,0 4,4 0,4",
    "1@2,2 3@2,2 1@4,0 1f@3,1 1@3,1 5@2,2 7@3,3",
  ),
  /** 45度違う向きが混ざり、大きい三角形の角が、影の斜めの辺の途中に来る。 */
  mixedKite: parseSolvedBoard(
    "0,0 6,0 5,1 5,5 2r,2r 1r,2r 0,1r",
    "7@3,3 5@4,2 1@2,0 0@0,1r 1@3,1 3@3,1 6@0,1r",
  ),
  /** 45度違う向きが混ざり、輪郭の角の座標に整数と √2 の両方が入る。 */
  mixedBlade: parseSolvedBoard(
    "1r,0 4r,0 4r,1r -1+2r,1+3r -1+2r,-1+3r 0,1r",
    "2@2r,1r 0@2r,1r 0@1r,0 0@1r,0 0@3r,0 3@2r,3r 2@3r,0",
  ),
} as const;

export function liftPiece(
  state: TangramState,
  pieceIndex: number,
): TangramState {
  return state.with(pieceIndex, { ...state[pieceIndex]!, position: null });
}

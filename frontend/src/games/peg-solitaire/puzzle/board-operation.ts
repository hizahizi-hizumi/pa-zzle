import type {
  PegSolitaireBoard,
  PegSolitairePegs,
} from "@/games/peg-solitaire/puzzle/board";
import {
  findPegSolitaireJump,
  isPegSolitaireStuck,
  type PegSolitaireJump,
} from "@/games/peg-solitaire/puzzle/rules";
import { applyPegSolitaireJump } from "@/games/peg-solitaire/puzzle/transitions";

export type PegSolitaireBoardState = {
  pegs: PegSolitairePegs;
  selectedHoleIndex: number | null;
};

export type PegSolitaireAction =
  | { type: "press"; holeIndex: number }
  /** ペグを引いて離した。`to` は離した所の穴で、盤の外なら null。 */
  | { type: "drop"; from: number; to: number | null };

export type PegSolitaireOperationDetail =
  | { type: "peg-selected" | "peg-deselected"; holeIndex: number }
  | { type: "jumped"; jump: PegSolitaireJump; dragged: boolean }
  /** 選んだペグが跳べない穴を押した。 */
  | { type: "rejected"; from: number; to: number }
  /** 引いたペグを元の穴へ戻した。`refusedBy` は、離した所の跳べない穴。元の穴か盤の外で離したなら、跳ぶのをやめただけなので null。 */
  | { type: "returned"; holeIndex: number; refusedBy: number | null };

export type PegSolitaireBoardChange = {
  state: PegSolitaireBoardState;
  operation: PegSolitaireOperationDetail;
};

function jump(
  { pegs }: PegSolitaireBoardState,
  jumpMove: PegSolitaireJump,
  dragged: boolean,
): PegSolitaireBoardChange {
  return {
    state: {
      pegs: applyPegSolitaireJump(pegs, jumpMove),
      selectedHoleIndex: null,
    },
    operation: { type: "jumped", jump: jumpMove, dragged },
  };
}

function pressHole(
  board: PegSolitaireBoard,
  state: PegSolitaireBoardState,
  holeIndex: number,
): PegSolitaireBoardChange | null {
  const { pegs, selectedHoleIndex } = state;
  if (pegs[holeIndex]) {
    const selecting = holeIndex !== selectedHoleIndex;
    // 跳べないペグも選べるようにする。選べないと、どのペグが跳べるかを先に教えることになる。
    return {
      state: { pegs, selectedHoleIndex: selecting ? holeIndex : null },
      operation: {
        type: selecting ? "peg-selected" : "peg-deselected",
        holeIndex,
      },
    };
  }
  if (selectedHoleIndex === null || board.holes[holeIndex] === undefined) {
    return null;
  }
  const found = findPegSolitaireJump(board, pegs, selectedHoleIndex, holeIndex);
  return found === null
    ? {
        state,
        operation: { type: "rejected", from: selectedHoleIndex, to: holeIndex },
      }
    : jump(state, found, false);
}

function dropPeg(
  board: PegSolitaireBoard,
  state: PegSolitaireBoardState,
  from: number,
  to: number | null,
): PegSolitaireBoardChange | null {
  const { pegs } = state;
  if (!pegs[from]) {
    return null;
  }
  const found =
    to === null ? null : findPegSolitaireJump(board, pegs, from, to);
  return found === null
    ? {
        // 引くことは、そのペグに選び直すこととみなすので、前に選んでいた別のペグの選択も外す。
        state: { pegs, selectedHoleIndex: null },
        operation: {
          type: "returned",
          holeIndex: from,
          refusedBy: to === from ? null : to,
        },
      }
    : jump(state, found, true);
}

/** 何も起きない操作では null。どのペグも跳べないと知らせた後は、動かせるように見せないよう、ペグを選ばせも引かせもしない。 */
export function operatePegSolitaireBoard(
  board: PegSolitaireBoard,
  state: PegSolitaireBoardState,
  action: PegSolitaireAction,
): PegSolitaireBoardChange | null {
  if (isPegSolitaireStuck(board, state.pegs)) {
    return null;
  }
  return action.type === "press"
    ? pressHole(board, state, action.holeIndex)
    : dropPeg(board, state, action.from, action.to);
}

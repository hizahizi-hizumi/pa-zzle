import {
  TSUME_REVERSI_CELL_COUNT,
  type TsumeReversiBoard,
} from "@/games/tsume-reversi/puzzle/board";
import { parseTsumeReversiBoard } from "@/games/tsume-reversi/puzzle/board-notation";
import {
  createTsumeReversiCellSet,
  emptyTsumeReversiCellSet,
} from "@/games/tsume-reversi/puzzle/cell-set";
import {
  applyTsumeReversiMove,
  findTsumeReversiMove,
  isTsumeReversiAllBlack,
  listTsumeReversiMoves,
} from "@/games/tsume-reversi/puzzle/rules";
import type {
  Tutorial,
  TutorialMoveOutcome,
  TutorialSituation,
  TutorialStep,
} from "@/games/tutorial";

export type TsumeReversiTutorialRuleId = "flip" | "goal";

export type TsumeReversiTutorialAction = { cellIndex: number };

export type TsumeReversiTutorialStep =
  TutorialStep<TsumeReversiTutorialRuleId> & {
    cellIndex: number;
  };

/** どの順に黒を置いても、白が打てないまま終わる盤を使う。 */
export type TsumeReversiTutorialBoardState = {
  board: TsumeReversiBoard;
  lastPlacedCellIndex: number | null;
};

const initialBoard = parseTsumeReversiBoard(
  "BBBBBB/BBBBB./BBBBBB/BBBBB./BBWWWW/.B.B.B",
);

const steps: readonly TsumeReversiTutorialStep[] = [
  {
    message: {
      headline: "白をはさめるマスに黒を置きます",
      detail: "はさんだ白は黒に変わります",
    },
    introducedRuleId: "flip",
    cellIndex: 32,
  },
];

export const TSUME_REVERSI_TUTORIAL_PROGRESS_STEP_COUNT = steps.length + 1;

function performTsumeReversiTutorialAction(
  {
    step,
  }: TutorialSituation<TsumeReversiTutorialRuleId, TsumeReversiTutorialStep>,
  state: TsumeReversiTutorialBoardState,
  { cellIndex }: TsumeReversiTutorialAction,
): { state: TsumeReversiTutorialBoardState; outcome: TutorialMoveOutcome } {
  if (step !== null && step.cellIndex !== cellIndex) {
    return { state, outcome: "ignored" };
  }
  const move = findTsumeReversiMove(state.board, "black", cellIndex);
  if (move === null) {
    return { state, outcome: "violated" };
  }
  const board = applyTsumeReversiMove(state.board, "black", move);
  return {
    state: { board, lastPlacedCellIndex: cellIndex },
    outcome:
      step !== null
        ? "stepped"
        : isTsumeReversiAllBlack(board)
          ? "solved"
          : "continued",
  };
}

/** 手を離した後の盤で、黒を置けるマスの1つ。 */
export function findTsumeReversiTutorialHint({
  board,
}: TsumeReversiTutorialBoardState): number | null {
  return listTsumeReversiMoves(board, "black")[0]?.cellIndex ?? null;
}

export const tsumeReversiTutorial: Tutorial<
  TsumeReversiTutorialRuleId,
  TsumeReversiTutorialStep,
  TsumeReversiTutorialBoardState,
  TsumeReversiTutorialAction
> = {
  intro: {
    purpose: "黒を置いて\n盤面の石を全部黒にするパズルです",
    goalCaption: "白が1つも無くなれば完成です",
  },
  rules: [
    { id: "flip", label: "はさんだ白は黒に変わります" },
    { id: "goal", label: "白が1つも無くなれば完成です" },
  ],
  steps,
  freePlay: {
    headline: "残りの白も黒にします",
    detail: "白が打てないので続けて黒を置けます",
  },
  completion: {
    home: {
      headline: "全部黒になって完成です",
      detail: "本番では白も打ち返してきます",
    },
    play: {
      headline: "全部黒になって完成です",
      detail: "プレイ中の盤面では白も打ち返してきます",
    },
  },
  start: () => ({ board: initialBoard, lastPlacedCellIndex: null }),
  goal: () => ({
    board: {
      black: createTsumeReversiCellSet(
        Array.from(
          { length: TSUME_REVERSI_CELL_COUNT },
          (_, cellIndex) => cellIndex,
        ),
      ),
      white: emptyTsumeReversiCellSet,
    },
    lastPlacedCellIndex: null,
  }),
  perform: performTsumeReversiTutorialAction,
  describeViolation: () => ({
    headline: "そのマスには置けません",
    detail: "黒と黒で白をはさめるマスを選びます",
  }),
};

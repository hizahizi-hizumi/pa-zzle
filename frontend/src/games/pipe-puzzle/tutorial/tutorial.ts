import {
  createUnlockedPipePuzzleState,
  type PipePuzzleBoard,
  type PipePuzzleBoardState,
} from "@/games/pipe-puzzle/puzzle/board";
import { parsePipePuzzleGrid } from "@/games/pipe-puzzle/puzzle/grid-notation";
import { isPipePuzzleSolved } from "@/games/pipe-puzzle/puzzle/rules";
import { turnPipePuzzlePipe } from "@/games/pipe-puzzle/puzzle/transitions";
import type {
  Tutorial,
  TutorialMessage,
  TutorialMoveOutcome,
  TutorialSituation,
  TutorialStep,
} from "@/games/tutorial";

export type PipePuzzleTutorialRuleId = "flow" | "edge" | "neighbor";

export type PipePuzzleTutorialAction = { cellIndex: number };

export type PipePuzzleTutorialStep = TutorialStep<PipePuzzleTutorialRuleId> & {
  /** この手順で答えの向きまで回すマス。 */
  cellIndex: number;
};

export type PipePuzzleTutorialHint = {
  cellIndex: number;
  message: TutorialMessage;
};

type PipePuzzleTutorialSituation = TutorialSituation<
  PipePuzzleTutorialRuleId,
  PipePuzzleTutorialStep
>;

const answer = parsePipePuzzleGrid(["┌─┐╷", "╵╷├┤", "╶┴┤╵", "╶─┴╴"]);
const start = parsePipePuzzleGrid(["└│┌╶", "╴╷┴┤", "╶┤┤╵", "╶─┴╷"]);

export const pipePuzzleTutorialBoard: PipePuzzleBoard = answer.board;

const steps: readonly PipePuzzleTutorialStep[] = [
  {
    message: {
      headline: "パイプを押すと右に90度回ります",
      detail: "口が向き合うと\nしずくのマスから水が流れます",
    },
    introducedRuleId: "flow",
    cellIndex: 6,
  },
  {
    message: {
      headline: "盤面の外とはつながりません",
      detail: "角の曲がったパイプは\n口を2つとも内側へ向けます",
    },
    introducedRuleId: "edge",
    cellIndex: 0,
  },
  {
    message: {
      headline: "左のパイプの口がこちらを向いています",
      detail: "口が向き合うように回します",
    },
    introducedRuleId: "neighbor",
    cellIndex: 1,
  },
];

function isAnswerTurn(state: PipePuzzleBoardState, cellIndex: number): boolean {
  return state.turns[cellIndex] === answer.turns[cellIndex];
}

function performPipePuzzleTutorialAction(
  { step }: PipePuzzleTutorialSituation,
  state: PipePuzzleBoardState,
  { cellIndex }: PipePuzzleTutorialAction,
): { state: PipePuzzleBoardState; outcome: TutorialMoveOutcome } {
  if (step !== null && cellIndex !== step.cellIndex) {
    return { state, outcome: "ignored" };
  }
  const next = turnPipePuzzlePipe(pipePuzzleTutorialBoard, state, cellIndex);
  if (step !== null) {
    return {
      state: next,
      outcome: isAnswerTurn(next, cellIndex) ? "stepped" : "continued",
    };
  }
  return {
    state: next,
    outcome: isPipePuzzleSolved(pipePuzzleTutorialBoard, next.turns)
      ? "solved"
      : "continued",
  };
}

/** 手を離した後の盤面で、次に回すマス。 */
export function findPipePuzzleTutorialHint(
  state: PipePuzzleBoardState,
): PipePuzzleTutorialHint | null {
  const cellIndex = state.turns.findIndex(
    (_, index) => !isAnswerTurn(state, index),
  );
  return cellIndex === -1
    ? null
    : {
        cellIndex,
        message: {
          headline: "このパイプの向きが違います",
          detail: "口が盤面の外や\n隣の口の無い側を向かないように回します",
        },
      };
}

export const PIPE_PUZZLE_TUTORIAL_PROGRESS_STEP_COUNT = steps.length + 1;

const freePlay: TutorialMessage = {
  headline: "残りのパイプも回します",
  detail: "盤面の端と隣の口を見ると\n向きが1つに決まります",
};

const howToPlayGuide = "迷ったら「遊び方」の解き方のコツを見ます";

export const pipePuzzleTutorial: Tutorial<
  PipePuzzleTutorialRuleId,
  PipePuzzleTutorialStep,
  PipePuzzleBoardState,
  PipePuzzleTutorialAction
> = {
  intro: {
    purpose: "パイプを回して\n全部に水を届けるパズルです",
    goalCaption: "しずくのマスから水が流れます",
  },
  rules: [
    { id: "flow", label: "口が向き合うと水が流れます" },
    { id: "edge", label: "盤面の外とはつながりません" },
    { id: "neighbor", label: "隣の口に合わせて向きを決めます" },
  ],
  steps,
  freePlay,
  completion: {
    home: {
      headline: "全部に水が届いて完成です",
      detail: `本番では決めたパイプを固定できます\n${howToPlayGuide}`,
    },
    play: {
      headline: "全部に水が届いて完成です",
      detail: `プレイ中の盤面では決めたパイプを固定できます\n${howToPlayGuide}`,
    },
  },
  start: () => createUnlockedPipePuzzleState(start.turns),
  goal: () => createUnlockedPipePuzzleState(answer.turns),
  perform: performPipePuzzleTutorialAction,
  // 回した結果が決まりに反することは無いので、今の一言をそのまま見せる。
  describeViolation: ({ step }) => step?.message ?? freePlay,
};

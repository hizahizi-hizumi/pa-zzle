import {
  isSameMatchstickPlace,
  type MatchstickBoard,
  type MatchstickPlace,
  matchstickDigitSlots,
  matchstickOperatorSlots,
} from "@/games/matchstick/puzzle/board";
import {
  createMatchstickBoard,
  isMatchstickSolved,
} from "@/games/matchstick/puzzle/equation";
import {
  canLiftMatchstick,
  type MatchstickPuzzle,
  moveMatchstick,
} from "@/games/matchstick/puzzle/moves";
import { findNextMatchstickTarget } from "@/games/matchstick/puzzle/next-step";
import { matchstickGuideExamples } from "@/games/matchstick/tutorial/guide-examples";
import type {
  Tutorial,
  TutorialMessage,
  TutorialMoveOutcome,
  TutorialSituation,
  TutorialStep,
} from "@/games/tutorial";

export type MatchstickTutorialRuleId = "change" | "limit";

export type MatchstickTutorialAction =
  | { kind: "lift"; stick: MatchstickPlace }
  | { kind: "release" }
  | {
      kind: "move";
      stick: MatchstickPlace;
      destination: MatchstickPlace;
    };

export type MatchstickTutorialStep = TutorialStep<MatchstickTutorialRuleId> & {
  /** この手順で持つ棒か、棒を置く場所。 */
  target: MatchstickPlace;
};

export type MatchstickTutorialBoardState = {
  board: MatchstickBoard;
  liftedStick: MatchstickPlace | null;
};

type MatchstickTutorialSituation = TutorialSituation<
  MatchstickTutorialRuleId,
  MatchstickTutorialStep
>;

export type MatchstickTutorialHint = {
  target: MatchstickPlace;
  message: TutorialMessage;
};

const { startEquation, answerEquation, moveLimit } =
  matchstickGuideExamples.tutorial;

export const matchstickTutorialPuzzle: MatchstickPuzzle = {
  startBoard: createMatchstickBoard(startEquation),
  moveLimit,
};

const answerBoard = createMatchstickBoard(answerEquation);

const plusStick: MatchstickPlace = {
  cellIndex: 1,
  slot: matchstickOperatorSlots.indexOf("vertical"),
};
const firstDestination: MatchstickPlace = {
  cellIndex: 4,
  slot: matchstickDigitSlots.indexOf("upper-left"),
};

const steps: readonly MatchstickTutorialStep[] = [
  {
    message: {
      headline: "「＋」の縦の棒を押します",
      detail: "棒を取ると「−」に変わります",
    },
    introducedRuleId: "change",
    target: plusStick,
  },
  {
    message: {
      headline: "薄く出た置き場所を押します",
      detail: "持った棒は引っ張っても動かせます",
    },
    introducedRuleId: null,
    target: firstDestination,
  },
];

function performGuidedAction(
  step: MatchstickTutorialStep,
  state: MatchstickTutorialBoardState,
  action: MatchstickTutorialAction,
): { state: MatchstickTutorialBoardState; outcome: TutorialMoveOutcome } {
  if (
    action.kind === "lift" &&
    state.liftedStick === null &&
    isSameMatchstickPlace(action.stick, step.target)
  ) {
    return {
      state: { ...state, liftedStick: action.stick },
      outcome: "stepped",
    };
  }
  if (
    action.kind === "move" &&
    state.liftedStick !== null &&
    isSameMatchstickPlace(action.stick, state.liftedStick) &&
    isSameMatchstickPlace(action.destination, step.target)
  ) {
    return {
      state: {
        board: moveMatchstick(
          matchstickTutorialPuzzle,
          state.board,
          action.stick,
          action.destination,
        ),
        liftedStick: null,
      },
      outcome: "stepped",
    };
  }
  return { state, outcome: "ignored" };
}

function performMatchstickTutorialAction(
  { step }: MatchstickTutorialSituation,
  state: MatchstickTutorialBoardState,
  action: MatchstickTutorialAction,
): { state: MatchstickTutorialBoardState; outcome: TutorialMoveOutcome } {
  if (step !== null) {
    return performGuidedAction(step, state, action);
  }
  switch (action.kind) {
    case "lift":
      return canLiftMatchstick(
        matchstickTutorialPuzzle,
        state.board,
        action.stick,
      )
        ? {
            state: { ...state, liftedStick: action.stick },
            outcome: "continued",
          }
        : { state, outcome: "ignored" };
    case "release":
      return state.liftedStick === null
        ? { state, outcome: "ignored" }
        : { state: { ...state, liftedStick: null }, outcome: "continued" };
    case "move": {
      const board = moveMatchstick(
        matchstickTutorialPuzzle,
        state.board,
        action.stick,
        action.destination,
      );
      return {
        state: { board, liftedStick: null },
        outcome: isMatchstickSolved(board) ? "solved" : "continued",
      };
    }
  }
}

export function findMatchstickTutorialHint({
  board,
  liftedStick,
}: MatchstickTutorialBoardState): MatchstickTutorialHint | null {
  const target = findNextMatchstickTarget(
    matchstickTutorialPuzzle,
    answerBoard,
    board,
    liftedStick,
  );
  return target === null
    ? null
    : {
        target,
        message: {
          headline:
            liftedStick === null
              ? "この棒を動かします"
              : "この置き場所に置きます",
          detail: null,
        },
      };
}

export const MATCHSTICK_TUTORIAL_PROGRESS_STEP_COUNT = steps.length + 1;

const freePlay: TutorialMessage = {
  headline: "あと1本動かして正しい式にします",
  detail: "動かした棒は何度でも置き直せます",
};

const completion: TutorialMessage = {
  headline: "正しい式になって完成です",
  detail: "動かす本数は画面の上に出ます",
};

export const matchstickTutorial: Tutorial<
  MatchstickTutorialRuleId,
  MatchstickTutorialStep,
  MatchstickTutorialBoardState,
  MatchstickTutorialAction
> = {
  intro: {
    purpose: "マッチ棒を動かして\n間違った式を直すパズルです",
    goalCaption: "計算の合う式になれば完成です",
  },
  rules: [
    { id: "change", label: "棒を動かすと別の数字や記号に変わります" },
    { id: "limit", label: "決められた本数だけ動かせます" },
  ],
  steps,
  freePlay,
  completion: { home: completion, play: completion },
  start: () => ({
    board: matchstickTutorialPuzzle.startBoard,
    liftedStick: null,
  }),
  goal: () => ({ board: answerBoard, liftedStick: null }),
  perform: performMatchstickTutorialAction,
  // 正しい形かどうかを途中で知らせないので、どの操作も違反にしない。
  describeViolation: () => freePlay,
};

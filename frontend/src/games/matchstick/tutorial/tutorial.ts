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
  countRemainingMatchstickMoves,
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

export type MatchstickTutorialRuleId = "digit" | "symbol";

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

const firstStick: MatchstickPlace = {
  cellIndex: 0,
  slot: matchstickDigitSlots.indexOf("upper-right"),
};
const firstDestination: MatchstickPlace = {
  cellIndex: 1,
  slot: matchstickOperatorSlots.indexOf("parallel"),
};

const steps: readonly MatchstickTutorialStep[] = [
  {
    message: {
      headline: "印の付いた棒を押して持ちます",
      detail: "棒が1本減ると8は6に変わります",
    },
    introducedRuleId: "digit",
    target: firstStick,
  },
  {
    message: {
      headline: "へこんだ場所を押して置きます",
      detail: "棒が1本増えると「−」は「＝」に変わります",
    },
    introducedRuleId: "symbol",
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
        : { state, outcome: "violated" };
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
              : "このへこんだ場所に置きます",
          detail: null,
        },
      };
}

export const MATCHSTICK_TUTORIAL_PROGRESS_STEP_COUNT = steps.length + 1;

const putBackDetail = "もとの場所に戻すと\nほかの棒を動かせます";

/** 手を離した後の一言。正しい式かどうかは本番と同じく知らせず、残りの本数でできることを言う。 */
export function getMatchstickFreePlayMessage({
  board,
}: MatchstickTutorialBoardState): TutorialMessage {
  const remaining = countRemainingMatchstickMoves(
    matchstickTutorialPuzzle,
    board,
  );
  return remaining === 0
    ? {
        headline: "動かした棒を\nほかの場所に置き直します",
        detail: putBackDetail,
      }
    : {
        headline: `あと${remaining}本動かして\n正しい式にします`,
        detail: "数字の棒も記号の棒も動かせます",
      };
}

const handedOverState: MatchstickTutorialBoardState = {
  board: moveMatchstick(
    matchstickTutorialPuzzle,
    matchstickTutorialPuzzle.startBoard,
    firstStick,
    firstDestination,
  ),
  liftedStick: null,
};

const completion: TutorialMessage = {
  headline: "正しい式になって完成です",
  detail: "動かせる本数は\nプレイ画面の上の「あと」に出ます",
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
    { id: "digit", label: "棒を動かすと別の数字に変わります" },
    { id: "symbol", label: "「＋」「−」「＝」も変えられます" },
  ],
  steps,
  freePlay: getMatchstickFreePlayMessage(handedOverState),
  completion: { home: completion, play: completion },
  start: () => ({
    board: matchstickTutorialPuzzle.startBoard,
    liftedStick: null,
  }),
  goal: () => ({ board: answerBoard, liftedStick: null }),
  perform: performMatchstickTutorialAction,
  // 正しい形かどうかは途中で知らせないので、違反は、本数を使い切って動かせない棒を押したことだけ。
  describeViolation: () => ({
    headline: "あと0本のときは\n動かした棒だけ持てます",
    detail: putBackDetail,
  }),
};

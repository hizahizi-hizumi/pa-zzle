import {
  isSameMatchstickPlace,
  type MatchstickBoard,
  type MatchstickPlace,
  matchstickDigitSlots,
} from "@/games/matchstick/puzzle/board";
import {
  createMatchstickBoard,
  isMatchstickSolved,
  readMatchstickEquation,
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
  stick: MatchstickPlace;
  destination: MatchstickPlace;
  /** 棒を持った後の一言。 */
  placeMessage: TutorialMessage;
  /** 置く場所を示すときの一言。 */
  destinationMessage: TutorialMessage;
};

export type MatchstickTutorialBoardState = {
  board: MatchstickBoard;
  liftedStick: MatchstickPlace | null;
};

type MatchstickTutorialSituation = TutorialSituation<
  MatchstickTutorialRuleId,
  MatchstickTutorialStep
>;

export type MatchstickTutorialHint =
  | { kind: "target"; target: MatchstickPlace; message: TutorialMessage }
  /** 動かさなくてよい棒を持っているので、放してから示す。 */
  | { kind: "release" };

const { startEquation, answerEquation, moveLimit } =
  matchstickGuideExamples.tutorial;

export const matchstickTutorialPuzzle: MatchstickPuzzle = {
  startBoard: createMatchstickBoard(startEquation),
  moveLimit,
};

const answerBoard = createMatchstickBoard(answerEquation);

const firstStep: MatchstickTutorialStep = {
  message: {
    headline: "印の付いた棒を押して持ちます",
    detail: "この棒を動かして6を9に変えます",
  },
  placeMessage: {
    headline: "6が9になる場所に置きます",
    detail: "へこんだ場所を押すと置けます",
  },
  destinationMessage: {
    headline: "6の右上のへこんだ場所を押して\n棒を置くと9になります",
    detail: null,
  },
  introducedRuleId: "digit",
  stick: { cellIndex: 0, slot: matchstickDigitSlots.indexOf("lower-left") },
  destination: {
    cellIndex: 0,
    slot: matchstickDigitSlots.indexOf("upper-right"),
  },
};

const steps: readonly MatchstickTutorialStep[] = [firstStep];

const startState: MatchstickTutorialBoardState = {
  board: matchstickTutorialPuzzle.startBoard,
  liftedStick: null,
};

const handedOverState: MatchstickTutorialBoardState = {
  board: moveMatchstick(
    matchstickTutorialPuzzle,
    startState.board,
    firstStep.stick,
    firstStep.destination,
  ),
  liftedStick: null,
};

function performGuidedAction(
  step: MatchstickTutorialStep,
  state: MatchstickTutorialBoardState,
  action: MatchstickTutorialAction,
): { state: MatchstickTutorialBoardState; outcome: TutorialMoveOutcome } {
  const { liftedStick } = state;
  if (action.kind === "release" && liftedStick !== null) {
    return { state: { ...state, liftedStick: null }, outcome: "continued" };
  }
  if (
    action.kind === "lift" &&
    liftedStick === null &&
    isSameMatchstickPlace(action.stick, step.stick)
  ) {
    return {
      state: { ...state, liftedStick: action.stick },
      outcome: "continued",
    };
  }
  if (
    action.kind === "move" &&
    liftedStick !== null &&
    isSameMatchstickPlace(action.stick, liftedStick) &&
    isSameMatchstickPlace(action.destination, step.destination)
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
  // 手を離した後の1本だけで解ける間は、手順で動かした棒を動かすようには言わない。
  const target =
    findNextMatchstickTarget(
      { startBoard: handedOverState.board, moveLimit: 1 },
      answerBoard,
      board,
      liftedStick,
    ) ??
    findNextMatchstickTarget(
      matchstickTutorialPuzzle,
      answerBoard,
      board,
      liftedStick,
    );
  if (target === null) {
    return null;
  }
  if (liftedStick === null) {
    return {
      kind: "target",
      target,
      message: { headline: "この棒を押して持ちます", detail: null },
    };
  }
  return isSameMatchstickPlace(target, liftedStick)
    ? { kind: "release" }
    : {
        kind: "target",
        target,
        message: {
          headline: "このへこんだ場所を押して\n棒を置きます",
          detail: describeSolvingChange(board, liftedStick, target),
        },
      };
}

/** 置くと正しい式になるときの、変わる字。 */
function describeSolvingChange(
  board: MatchstickBoard,
  stick: MatchstickPlace,
  destination: MatchstickPlace,
): string | null {
  const moved = moveMatchstick(
    matchstickTutorialPuzzle,
    board,
    stick,
    destination,
  );
  const before = readMatchstickEquation(board);
  const after = readMatchstickEquation(moved);
  if (before === null || after === null || !isMatchstickSolved(moved)) {
    return null;
  }
  const changes = [...before].flatMap((character, index) => {
    const changed = after[index];
    return changed === undefined || changed === character
      ? []
      : [`${toShownCharacter(character)}は${toShownCharacter(changed)}に`];
  });
  return `${changes.join("、")}変わります`;
}

function toShownCharacter(character: string): string {
  return /\d/.test(character) ? character : `「${toShownEquation(character)}」`;
}

export const MATCHSTICK_TUTORIAL_PROGRESS_STEP_COUNT = steps.length + 1;

/** 手を離した後の一言。本数を使い切っても正しい式でなければ、今の式のどこが違うかと、次にすることを言う。 */
export function getMatchstickFreePlayMessage({
  board,
}: MatchstickTutorialBoardState): TutorialMessage {
  const remaining = countRemainingMatchstickMoves(
    matchstickTutorialPuzzle,
    board,
  );
  if (remaining > 0) {
    return {
      headline: `あと${remaining}本動かして\n正しい式にします`,
      detail:
        "棒のあった字も置いた先の字も変わります\n「＋」「−」「＝」の棒も動かせます",
    };
  }
  const equation = readMatchstickEquation(board);
  return {
    headline:
      equation === null
        ? describeUnreadableCells(board)
        : `${toShownEquation(equation)}は正しい式ではありません`,
    detail:
      "動かした棒をほかの場所に置き直します\nもとの場所に戻すとほかの棒を動かせます",
  };
}

function describeUnreadableCells(board: MatchstickBoard): string {
  const unreadableCells = board.flatMap((cell, index) =>
    readMatchstickEquation([cell]) === null ? [{ cell, index }] : [],
  );
  const positions = unreadableCells
    .map(({ index }) => `${index + 1}文字目`)
    .join("と");
  const shapes = [
    ...new Set(
      unreadableCells.map(({ cell }) =>
        cell.kind === "digit" ? "数字" : "記号",
      ),
    ),
  ].join("や");
  return `左から${positions}が\n${shapes}の形になっていません`;
}

function toShownEquation(equation: string): string {
  return equation
    .replaceAll("+", "＋")
    .replaceAll("-", "−")
    .replaceAll("=", "＝");
}

const completion: TutorialMessage = {
  headline: "正しい式になって完成です",
  detail:
    "問題を解くときは\n式が間違っていても何も出ません\nあと0本で正しい式でなければミスに数えます",
};

export const matchstickTutorial: Tutorial<
  MatchstickTutorialRuleId,
  MatchstickTutorialStep,
  MatchstickTutorialBoardState,
  MatchstickTutorialAction
> = {
  intro: {
    purpose: "マッチ棒を動かして\n間違った式を直すパズルです",
    goalCaption: "決められた本数の棒を動かして\n正しい式にすると完成です",
  },
  rules: [
    { id: "digit", label: "棒を動かして数字を変えられます" },
    { id: "symbol", label: "数字だけでなく「＋」「−」「＝」も変えられます" },
  ],
  steps,
  freePlay: getMatchstickFreePlayMessage(handedOverState),
  completion: { home: completion, play: completion },
  start: () => startState,
  goal: () => ({ board: answerBoard, liftedStick: null }),
  perform: performMatchstickTutorialAction,
  // 正しい式でないことは残りの本数と合わせて伝えるので、違反は、本数を使い切って動かせない棒を押したことだけ。
  describeViolation: () => ({
    headline: "動かした棒をもとの場所に戻すと\nほかの棒を動かせます",
    detail: "あと0本のときに持てるのは\n動かした棒だけです",
  }),
};

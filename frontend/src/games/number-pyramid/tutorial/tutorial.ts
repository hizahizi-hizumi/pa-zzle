import { parseNumberPyramidBoard } from "@/games/number-pyramid/puzzle/board";
import type { NumberPyramidDigit } from "@/games/number-pyramid/puzzle/number-entry";
import {
  findNumberPyramidViolations,
  listNumberPyramidViolatingCells,
  type NumberPyramidViolations,
} from "@/games/number-pyramid/puzzle/rules";
import {
  createNumberPyramidSession,
  getNumberPyramidSessionBoard,
  inputNumberPyramidSessionDigit,
  type NumberPyramidSession,
  selectNumberPyramidSessionCell,
} from "@/games/number-pyramid/session/session";
import type {
  Tutorial,
  TutorialMessage,
  TutorialMoveOutcome,
  TutorialSituation,
  TutorialStep,
} from "@/games/tutorial";

export type NumberPyramidTutorialRuleId = "sum" | "distinct";

export type NumberPyramidTutorialAction =
  | { type: "select"; cellIndex: number }
  | { type: "input"; digit: NumberPyramidDigit };

export type NumberPyramidTutorialStep =
  TutorialStep<NumberPyramidTutorialRuleId> & {
    /** この手順で、選んで数字を入れるマス。 */
    cellIndex: number;
    digit: NumberPyramidDigit;
  };

type NumberPyramidTutorialSituation = TutorialSituation<
  NumberPyramidTutorialRuleId,
  NumberPyramidTutorialStep
>;

const clues = parseNumberPyramidBoard([".", "12 .", ". . 5", "5 3 . ."]);

const solution = parseNumberPyramidBoard(["21", "12 9", "8 4 5", "5 3 1 4"]);

const steps: readonly NumberPyramidTutorialStep[] = [
  {
    message: {
      headline: "上のマスには\n下の2マスを足した数が入ります",
      detail: "5と3の上のマスを選んで8を入れます",
    },
    introducedRuleId: "sum",
    cellIndex: 4,
    digit: 8,
  },
  {
    message: {
      headline: "上の数から引いて\n下の数を決められます",
      detail: "12の下の空いたマスに4を入れます",
    },
    introducedRuleId: null,
    cellIndex: 5,
    digit: 4,
  },
  {
    message: {
      headline: "いちばん下の段には1〜9が入り\n同じ数は2回使えません",
      detail: "4の下の空いたマスに1を入れます",
    },
    introducedRuleId: "distinct",
    cellIndex: 2,
    digit: 1,
  },
];

// 手順の中では時刻を使わないので、いつ始めても同じ盤面になる値にする。
const TUTORIAL_TIME = 0;

function operate(
  session: NumberPyramidSession,
  action: NumberPyramidTutorialAction,
): NumberPyramidSession {
  return action.type === "select"
    ? selectNumberPyramidSessionCell(session, action.cellIndex)
    : inputNumberPyramidSessionDigit(
        session,
        "value",
        action.digit,
        TUTORIAL_TIME,
      );
}

function createGoalSession(): NumberPyramidSession {
  const session = createNumberPyramidSession({ clues }, TUTORIAL_TIME);
  return {
    ...session,
    puzzleState: { ...session.puzzleState, cells: solution.cells },
  };
}

export function findNumberPyramidTutorialViolations(
  session: NumberPyramidSession,
): NumberPyramidViolations {
  return findNumberPyramidViolations(
    getNumberPyramidSessionBoard(session),
    session.selectedCellIndex,
  );
}

function isGuidedAction(
  { cellIndex, digit }: NumberPyramidTutorialStep,
  session: NumberPyramidSession,
  action: NumberPyramidTutorialAction,
): boolean {
  return action.type === "select"
    ? action.cellIndex === cellIndex
    : session.selectedCellIndex === cellIndex && action.digit === digit;
}

function performNumberPyramidTutorialAction(
  { step }: NumberPyramidTutorialSituation,
  session: NumberPyramidSession,
  action: NumberPyramidTutorialAction,
): { state: NumberPyramidSession; outcome: TutorialMoveOutcome } {
  if (step !== null && !isGuidedAction(step, session, action)) {
    return { state: session, outcome: "ignored" };
  }
  const state = operate(session, action);
  if (state === session) {
    return { state, outcome: "ignored" };
  }
  if (state.status === "cleared") {
    return { state, outcome: "solved" };
  }
  if (step !== null) {
    return {
      state,
      outcome: action.type === "input" ? "stepped" : "continued",
    };
  }
  const violated =
    listNumberPyramidViolatingCells(findNumberPyramidTutorialViolations(state))
      .size > 0;
  return { state, outcome: violated ? "violated" : "continued" };
}

const violationMessage: TutorialMessage = {
  headline: "赤い所は足し算が合っていません",
  detail: "別の数字を押すと入れ直せます",
};

export const NUMBER_PYRAMID_TUTORIAL_PROGRESS_STEP_COUNT = steps.length + 1;

const completionMessage: TutorialMessage = {
  headline: "全部のマスが埋まって完成です",
  detail: "いちばん下の段がそろうと\n残りのマスは自動で埋まります",
};

export const numberPyramidTutorial: Tutorial<
  NumberPyramidTutorialRuleId,
  NumberPyramidTutorialStep,
  NumberPyramidSession,
  NumberPyramidTutorialAction
> = {
  intro: {
    purpose: "足し算のピラミッドを\n完成させるパズルです",
    goalCaption: "全部のマスに数を入れます",
  },
  rules: [
    { id: "sum", label: "上のマスは下の2マスを足した数になります" },
    { id: "distinct", label: "いちばん下の段では同じ数を2回使えません" },
  ],
  steps,
  freePlay: {
    headline: "残りのマスも埋めます",
    detail: "いちばん下の段の最後の数を考えます",
  },
  completion: { home: completionMessage, play: completionMessage },
  start: () => createNumberPyramidSession({ clues }, TUTORIAL_TIME),
  goal: createGoalSession,
  perform: performNumberPyramidTutorialAction,
  describeViolation: () => violationMessage,
};

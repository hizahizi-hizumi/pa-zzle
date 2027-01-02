import {
  listNumberPyramidSums,
  type NumberPyramidCell,
  type NumberPyramidSum,
  parseNumberPyramidBoard,
} from "@/games/number-pyramid/puzzle/board";
import type { NumberPyramidDigit } from "@/games/number-pyramid/puzzle/number-entry";
import {
  fillNumberPyramidSums,
  listNumberPyramidViolatingCells,
} from "@/games/number-pyramid/puzzle/rules";
import {
  createNumberPyramidSession,
  findNumberPyramidSessionViolations,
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
    /** 選んで数を入れるマス。 */
    cellIndex: number;
    /** 操作を教える手順。押す数字を指し、ほかの数字は受けない。 */
    guidesDigits: boolean;
    /** マスを選んだ後の一言。`null` なら選ぶ前のまま見せる。 */
    selectedMessage: TutorialMessage | null;
    focusCellIndices: readonly number[];
    selectedFocusCellIndices: readonly number[];
  };

export type NumberPyramidTutorialSituation = TutorialSituation<
  NumberPyramidTutorialRuleId,
  NumberPyramidTutorialStep
>;

export type NumberPyramidTutorialHint = {
  cellIndex: number;
  focusCellIndices: readonly number[];
  message: TutorialMessage;
};

const clues = parseNumberPyramidBoard([
  ".",
  ". 45",
  ". . .",
  "3 4 . .",
  ". . . . .",
]);

/** 遊ぶ人が入れる数を全部入れた盤面。残りのマスは、足し算で埋まる。 */
const entered = parseNumberPyramidBoard([
  ".",
  ". 45",
  "7 . .",
  "3 4 . 17",
  "2 1 3 9 8",
]);

const answer = fillNumberPyramidSums(entered);

const operationCell = 8;
const sumCell = 9;
const sharedCell = 1;
const baseCells = [0, 1, 2, 3, 4];
/** 17 の下の2マス。2つの数の並びは、45 に合うかで決まる。 */
const lastPairCells = [3, 4] as const;
const lastPairTotalCell = 8;
const lastPairCheckCell = 13;

const pairMessage: TutorialMessage = {
  headline: "足して3になる2つの数は1と2だけです",
  detail: "1と2のうち4の下にも入る方を押します",
};

const steps: readonly NumberPyramidTutorialStep[] = [
  {
    message: {
      headline: "マスを選んで下の数字を押します",
      detail: "印のマスに17を入れます",
    },
    selectedMessage: {
      headline: "1と7を続けて押すと17が入ります",
      detail: null,
    },
    introducedRuleId: null,
    cellIndex: operationCell,
    guidesDigits: true,
    focusCellIndices: [],
    selectedFocusCellIndices: [],
  },
  {
    message: {
      headline: "上のマスには\nすぐ下の2マスを足した数を入れます",
      detail: null,
    },
    selectedMessage: null,
    introducedRuleId: "sum",
    cellIndex: sumCell,
    guidesDigits: false,
    focusCellIndices: [sumCell, 5, 6],
    selectedFocusCellIndices: [sumCell, 5, 6],
  },
  {
    message: {
      headline: "いちばん下の段には\n1〜9から選んで全部違う数を入れます",
      detail: "印のマスに入る数を考えます",
    },
    selectedMessage: pairMessage,
    introducedRuleId: "distinct",
    cellIndex: sharedCell,
    guidesDigits: false,
    focusCellIndices: baseCells,
    selectedFocusCellIndices: [5, 6, 0, 1, 2],
  },
];

const sums = listNumberPyramidSums(clues.baseSize);

// 手順の中では時刻を使わないので、いつ始めても同じ盤面になる値にする。
const TUTORIAL_TIME = 0;

function getCell(
  session: NumberPyramidSession,
  cellIndex: number,
): NumberPyramidCell {
  return session.puzzleState.cells[cellIndex] ?? null;
}

function isAnswered(session: NumberPyramidSession, cellIndex: number): boolean {
  return getCell(session, cellIndex) === answer.cells[cellIndex];
}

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
    puzzleState: { ...session.puzzleState, cells: entered.cells },
  };
}

function isStepCellSelected(
  step: NumberPyramidTutorialStep,
  session: NumberPyramidSession,
): boolean {
  return session.selectedCellIndex === step.cellIndex;
}

/** 操作を教える手順で、次に押す数字。ほかの手順と、マスを選ぶ前は `null`。 */
export function getNumberPyramidTutorialCuedDigit(
  { step }: NumberPyramidTutorialSituation,
  session: NumberPyramidSession,
): NumberPyramidDigit | null {
  if (!step?.guidesDigits || !isStepCellSelected(step, session)) {
    return null;
  }
  const writtenLength = String(getCell(session, step.cellIndex) ?? "").length;
  const digit = String(answer.cells[step.cellIndex])[writtenLength];
  return digit === undefined ? null : (Number(digit) as NumberPyramidDigit);
}

function isStepAction(
  situation: NumberPyramidTutorialSituation,
  session: NumberPyramidSession,
  action: NumberPyramidTutorialAction,
): boolean {
  const { step } = situation;
  if (step === null) {
    return true;
  }
  if (action.type === "select") {
    return action.cellIndex === step.cellIndex;
  }
  return (
    !step.guidesDigits ||
    action.digit === getNumberPyramidTutorialCuedDigit(situation, session)
  );
}

function hasViolation(session: NumberPyramidSession): boolean {
  return (
    listNumberPyramidViolatingCells(findNumberPyramidSessionViolations(session))
      .size > 0
  );
}

function performNumberPyramidTutorialAction(
  situation: NumberPyramidTutorialSituation,
  session: NumberPyramidSession,
  action: NumberPyramidTutorialAction,
): { state: NumberPyramidSession; outcome: TutorialMoveOutcome } {
  const state = isStepAction(situation, session, action)
    ? operate(session, action)
    : session;
  if (state === session) {
    return { state, outcome: "ignored" };
  }
  if (state.status === "cleared") {
    return { state, outcome: "solved" };
  }
  if (situation.step !== null && isAnswered(state, situation.step.cellIndex)) {
    return { state, outcome: "stepped" };
  }
  return { state, outcome: hasViolation(state) ? "violated" : "continued" };
}

/** 当てはまらない数だけが入っている手順で、そのわけを言う。 */
function describeMisfit(
  step: NumberPyramidTutorialStep,
  session: NumberPyramidSession,
): TutorialMessage | null {
  const value = getCell(session, step.cellIndex);
  if (step.cellIndex !== sharedCell || value === null) {
    return null;
  }
  const totals = sums
    .filter(({ addendCellIndices }) => addendCellIndices.includes(sharedCell))
    .map(({ totalCellIndex }) => clues.cells[totalCellIndex] ?? 0);
  const unfilledTotal = totals.find((total) => total <= value);
  if (unfilledTotal !== undefined) {
    return {
      headline: `${value}を入れると\n${unfilledTotal}の下のもう1マスが埋まりません`,
      detail: pairMessage.headline,
    };
  }
  const repeatedTotal = totals.find((total) => total === value * 2);
  return repeatedTotal === undefined
    ? null
    : {
        headline: `${value}を入れると${repeatedTotal}の下が${value}と${value}になります`,
        detail: "いちばん下の段には全部違う数を入れます",
      };
}

/** 手を引く間の一言。違反しているときと、手を離した後は `null`。 */
export function describeNumberPyramidTutorialStep(
  { step }: NumberPyramidTutorialSituation,
  session: NumberPyramidSession,
): TutorialMessage | null {
  if (step === null || hasViolation(session)) {
    return null;
  }
  return (
    describeMisfit(step, session) ??
    (isStepCellSelected(step, session) ? step.selectedMessage : null) ??
    step.message
  );
}

/** 手を決める物として、盤面の中で浮かび上がらせるマス。 */
export function listNumberPyramidTutorialFocusCells(
  { step }: NumberPyramidTutorialSituation,
  session: NumberPyramidSession,
): readonly number[] {
  if (step === null) {
    return [];
  }
  return isStepCellSelected(step, session)
    ? step.selectedFocusCellIndices
    : step.focusCellIndices;
}

function listSumCells({
  totalCellIndex,
  addendCellIndices,
}: NumberPyramidSum): number[] {
  return [totalCellIndex, ...addendCellIndices];
}

/** 合わない数は複数のマスに分かれるので、今触っているマスを先に直せるようにする。 */
export function findNumberPyramidTutorialFixCell(
  session: NumberPyramidSession,
): number | null {
  const wrongCells = session.puzzleState.cells.flatMap((value, cellIndex) =>
    value !== null && value !== answer.cells[cellIndex] ? [cellIndex] : [],
  );
  const selected = session.selectedCellIndex;
  return selected !== null && wrongCells.includes(selected)
    ? selected
    : (wrongCells[0] ?? null);
}

function describeNumberPyramidTutorialViolation(
  { step }: NumberPyramidTutorialSituation,
  session: NumberPyramidSession,
): TutorialMessage {
  const board = getNumberPyramidSessionBoard(session);
  const { mismatchedSums, repeatedBaseCellIndices } =
    findNumberPyramidSessionViolations(session);
  const detail =
    step === null
      ? "印のマスを選んで別の数字を押します"
      : "別の数字を押して変えます";
  const [repeatedCell] = repeatedBaseCellIndices;
  if (repeatedCell !== undefined) {
    return {
      headline: `いちばん下の段に${board.cells[repeatedCell]}が2つあります`,
      detail,
    };
  }
  const selected = session.selectedCellIndex;
  const mismatched =
    mismatchedSums.find(
      (sum) => selected !== null && listSumCells(sum).includes(selected),
    ) ?? mismatchedSums[0];
  if (mismatched === undefined) {
    throw new RangeError("Number pyramid tutorial has no violation");
  }
  const [left, right] = mismatched.addendCellIndices;
  return {
    headline: `${board.cells[left]}と${board.cells[right]}を足しても${board.cells[mismatched.totalCellIndex]}になりません`,
    detail,
  };
}

/** いちばん下の段のマスで、上のマスから隣のマスを引いて決まる所。 */
function findSubtractionHint(
  session: NumberPyramidSession,
): NumberPyramidTutorialHint | null {
  for (const sum of sums) {
    const [left, right] = sum.addendCellIndices;
    const total = getCell(session, sum.totalCellIndex);
    for (const [cellIndex, neighbor] of [
      [left, right],
      [right, left],
    ] as const) {
      if (
        baseCells.includes(cellIndex) &&
        total !== null &&
        getCell(session, cellIndex) === null &&
        isAnswered(session, neighbor)
      ) {
        return {
          cellIndex,
          focusCellIndices: listSumCells(sum),
          message: {
            headline: `${total}から${getCell(session, neighbor)}を引くと\n印のマスの数が決まります`,
            detail: null,
          },
        };
      }
    }
  }
  return null;
}

/** 手を離した後に求められたときだけ見せる、次に考える所。 */
export function findNumberPyramidTutorialHint(
  session: NumberPyramidSession,
): NumberPyramidTutorialHint | null {
  const changedCell = [operationCell, sumCell, sharedCell].find(
    (cellIndex) => !isAnswered(session, cellIndex),
  );
  if (changedCell !== undefined) {
    return {
      cellIndex: changedCell,
      focusCellIndices: [],
      message: {
        headline: "印のマスの数をもう一度考えます",
        detail: "別の数字を押すと数が変わります",
      },
    };
  }
  const pairCell = lastPairCells.find(
    (cellIndex) => !isAnswered(session, cellIndex),
  );
  return (
    findSubtractionHint(session) ??
    (pairCell === undefined
      ? null
      : {
          cellIndex: pairCell,
          focusCellIndices: [
            ...lastPairCells,
            lastPairTotalCell,
            lastPairCheckCell,
          ],
          message: {
            headline: "足して17になる2つの数は\n8と9だけです",
            detail: "上へ足していくと45になる方を\n印のマスに入れます",
          },
        })
  );
}

const releasedBaseCells = baseCells.filter(
  (cellIndex) => cellIndex !== sharedCell,
);

export const NUMBER_PYRAMID_TUTORIAL_PROGRESS_STEP_COUNT =
  steps.length + releasedBaseCells.length;

/** 答えと合うかは映さない。全部入れても、決まりに合わないうちは終わりまで進めない。 */
export function getNumberPyramidTutorialProgressRatio(
  { step }: NumberPyramidTutorialSituation,
  session: NumberPyramidSession,
): number {
  const finishedStepCount = step === null ? steps.length : steps.indexOf(step);
  const filledCount = releasedBaseCells.filter(
    (cellIndex) => getCell(session, cellIndex) !== null,
  ).length;
  return (
    Math.min(
      finishedStepCount + filledCount,
      NUMBER_PYRAMID_TUTORIAL_PROGRESS_STEP_COUNT - 1,
    ) / NUMBER_PYRAMID_TUTORIAL_PROGRESS_STEP_COUNT
  );
}

export const numberPyramidTutorial: Tutorial<
  NumberPyramidTutorialRuleId,
  NumberPyramidTutorialStep,
  NumberPyramidSession,
  NumberPyramidTutorialAction
> = {
  intro: {
    purpose: "下の2マスを足した数を上に入れて\nピラミッドを埋めるパズルです",
    goalCaption: "全部のマスを埋めると完成です",
  },
  rules: [
    { id: "sum", label: "上のマスにはすぐ下の2マスを足した数を入れます" },
    { id: "distinct", label: "いちばん下の段には全部違う数を入れます" },
  ],
  steps,
  freePlay: {
    headline: "いちばん下の段の残りも埋めます",
    detail: "全部埋めると上の空いたマスも自動で埋まります",
  },
  completion: {
    home: {
      headline: "完成です",
      detail: "本番でも足し算と引き算で決まらないときは\n入る数の組を考えます",
    },
    play: {
      headline: "完成です",
      detail: "プレイ中の盤面と同じルールです",
    },
  },
  start: () => createNumberPyramidSession({ clues }, TUTORIAL_TIME),
  goal: createGoalSession,
  perform: performNumberPyramidTutorialAction,
  describeViolation: describeNumberPyramidTutorialViolation,
};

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
  TutorialRule,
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
    /** マスを選んだ後の一言。 */
    selectedMessage: TutorialMessage;
    focusCellIndices: readonly number[];
    /** マスを選んだ後に、一言が言う所のマス。 */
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

/** 2段上の数と、その下にあるいちばん下の段の3マス。`middle` の数は、`total` に2回足される。 */
type NumberPyramidTutorialSpan = {
  total: number;
  /** 左から順に、すぐ下の2マス。 */
  halves: readonly [left: number, right: number];
  left: number;
  middle: number;
  right: number;
};

const clues = parseNumberPyramidBoard([
  ".",
  ". .",
  ". . .",
  ". 8 . 16",
  ". . . . .",
  "9 3 . . . .",
]);

/** 遊ぶ人が入れる数を全部入れた盤面。残りのマスは、足し算で埋まる。 */
const entered = parseNumberPyramidBoard([
  ".",
  ". .",
  ". . .",
  ". 8 . 16",
  "12 . . . .",
  "9 3 2 1 4 7",
]);

const answer = fillNumberPyramidSums(entered);

const sumCell = 6;
const baseCells = [0, 1, 2, 3, 4, 5];
const guidedSpan: NumberPyramidTutorialSpan = {
  total: 12,
  halves: [7, 8],
  left: 1,
  middle: 2,
  right: 3,
};
const releasedSpan: NumberPyramidTutorialSpan = {
  total: 14,
  halves: [9, 10],
  left: 3,
  middle: 4,
  right: 5,
};

const steps: readonly NumberPyramidTutorialStep[] = [
  {
    message: {
      headline: "上のマスには\nすぐ下の2マスを足した数を入れます",
      detail: "印のマスを押して選びます",
    },
    selectedMessage: {
      headline: "すぐ下の9と3を足した数を入れます",
      detail: "2桁の数は盤面の下に並んだ数字を\n1つずつ続けて押すと入ります",
    },
    introducedRuleId: "sum",
    cellIndex: sumCell,
    focusCellIndices: [sumCell, 0, 1],
    selectedFocusCellIndices: [sumCell, 0, 1],
  },
  {
    message: {
      headline: "いちばん下の段には\n1〜9から選んで全部違う数を入れます",
      detail: "印のマスを押して選び\n2段上の8から数を考えます",
    },
    selectedMessage: describeSpan(3, 8),
    introducedRuleId: "distinct",
    cellIndex: guidedSpan.middle,
    focusCellIndices: [...listSpanCells(guidedSpan), ...baseCells],
    selectedFocusCellIndices: listSpanCells(guidedSpan),
  },
];

const sums = listNumberPyramidSums(clues.baseSize);

// 手順の中では時刻を使わないので、いつ始めても同じ盤面になる値にする。
const TUTORIAL_TIME = 0;

/** 空いた真ん中と右の数を、2段上の数から考えるための一言。 */
function describeSpan(
  left: NumberPyramidCell,
  total: NumberPyramidCell,
): TutorialMessage {
  return {
    headline: `左の${left}＋真ん中＋真ん中＋右のマスが\n2段上の${total}になる数を入れます`,
    detail: "真ん中のマスの数は上の2マスの\n両方に足すので2回足します",
  };
}

function listSpanCells({
  total,
  halves,
  left,
  middle,
  right,
}: NumberPyramidTutorialSpan): number[] {
  return [total, ...halves, left, middle, right];
}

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

function isStepAction(
  { step }: NumberPyramidTutorialSituation,
  session: NumberPyramidSession,
  action: NumberPyramidTutorialAction,
): boolean {
  if (step === null) {
    return true;
  }
  const cellIndex =
    action.type === "select" ? action.cellIndex : session.selectedCellIndex;
  return cellIndex === step.cellIndex;
}

function hasViolation(session: NumberPyramidSession): boolean {
  return (
    listNumberPyramidViolatingCells(findNumberPyramidSessionViolations(session))
      .size > 0
  );
}

/** 選んだままだと、次の手順の数字が、終えた手順のマスに入る。 */
function deselectCell(session: NumberPyramidSession): NumberPyramidSession {
  return { ...session, selectedCellIndex: null, editingCell: null };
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
    return { state: deselectCell(state), outcome: "stepped" };
  }
  return { state, outcome: hasViolation(state) ? "violated" : "continued" };
}

/** 赤くならないが当てはまらない数が入っているときに、そのわけを言う。 */
function describeMisfit(
  step: NumberPyramidTutorialStep,
  session: NumberPyramidSession,
): TutorialMessage | null {
  const { total, left, middle } = guidedSpan;
  const value = getCell(session, step.cellIndex);
  if (step.cellIndex !== middle || value === null) {
    return null;
  }
  const totalValue = clues.cells[total] ?? 0;
  const leftValue = clues.cells[left] ?? 0;
  const rightValue = totalValue - leftValue - value * 2;
  return rightValue < 1
    ? {
        headline: `左の${leftValue}に${value}を2回足すと\n${totalValue}より大きくなります`,
        detail: step.selectedMessage.detail,
      }
    : {
        headline: `左の${leftValue}に${value}を2回足すと${leftValue + value * 2}なので\n${totalValue}にするには右のマスが${rightValue}になります`,
        detail: `左の${leftValue}と同じ数になるので\n全部違う数になる別の数を入れます`,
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
    (session.selectedCellIndex === step.cellIndex
      ? step.selectedMessage
      : step.message)
  );
}

/** 手を引く間の、一言が言う所のマス。違反しているときは、いちばん下の段の重なりも言うので、絞らない。 */
export function listNumberPyramidTutorialStepFocusCells(
  step: NumberPyramidTutorialStep,
  session: NumberPyramidSession,
): readonly number[] {
  return session.selectedCellIndex === step.cellIndex && !hasViolation(session)
    ? step.selectedFocusCellIndices
    : step.focusCellIndices;
}

function listWrongCells({ puzzleState }: NumberPyramidSession): number[] {
  return puzzleState.cells.flatMap((value, cellIndex) =>
    value !== null && value !== answer.cells[cellIndex] ? [cellIndex] : [],
  );
}

function listSumCells({
  totalCellIndex,
  addendCellIndices,
}: NumberPyramidSum): number[] {
  return [totalCellIndex, ...addendCellIndices];
}

/** そのマスの数を決めている、遊ぶ人が入れたマスか最初からあるマス。足し算で埋まったマスは、すぐ下の2マスへたどる。 */
function listSourceCells(
  session: NumberPyramidSession,
  cellIndex: number,
): number[] {
  const sum = sums.find(({ totalCellIndex }) => totalCellIndex === cellIndex);
  return getCell(session, cellIndex) !== null || sum === undefined
    ? [cellIndex]
    : [
        ...new Set(
          sum.addendCellIndices.flatMap((addend) =>
            listSourceCells(session, addend),
          ),
        ),
      ];
}

function describeCorrection(
  cellIndex: number,
  { selectedCellIndex }: NumberPyramidSession,
): string {
  return cellIndex === selectedCellIndex
    ? "盤面の下に並んだ別の数字を押すと\n数が変わります"
    : "印のマスを選んで盤面の下に並んだ\n別の数字を押すと数が変わります";
}

export type NumberPyramidTutorialViolation = {
  /** 直すマス。 */
  cellIndex: number;
  /** 一言が言う所のマス。 */
  focusCellIndices: readonly number[];
  message: TutorialMessage;
};

/** そのマスの数のせいで決まりに合わない所。無ければ `null`。 */
function explainWrongCell(
  session: NumberPyramidSession,
  cellIndex: number,
): Omit<NumberPyramidTutorialViolation, "cellIndex"> | null {
  const { cells } = getNumberPyramidSessionBoard(session);
  const { mismatchedSums, repeatedBaseCellIndices } =
    findNumberPyramidSessionViolations(session);
  const detail = describeCorrection(cellIndex, session);

  if (repeatedBaseCellIndices.includes(cellIndex)) {
    const count = repeatedBaseCellIndices.filter(
      (repeated) => cells[repeated] === cells[cellIndex],
    ).length;
    return {
      focusCellIndices: repeatedBaseCellIndices,
      message: {
        headline: `いちばん下の段に${cells[cellIndex]}が${count}つあります`,
        detail,
      },
    };
  }

  const directSum = mismatchedSums.find((sum) =>
    listSumCells(sum).includes(cellIndex),
  );
  const sum =
    directSum ??
    mismatchedSums.find(({ addendCellIndices }) =>
      addendCellIndices.some((addend) =>
        listSourceCells(session, addend).includes(cellIndex),
      ),
    );
  if (sum === undefined) {
    return null;
  }
  const { totalCellIndex, addendCellIndices } = sum;
  const [left, right] = addendCellIndices.map(
    (addend) => cells[addend] ?? 0,
  ) as [number, number];
  const total = cells[totalCellIndex];
  const sourceCellIndices =
    directSum === undefined
      ? addendCellIndices.flatMap((addend) => listSourceCells(session, addend))
      : [];
  const addsUpFromBase =
    sourceCellIndices.length > 0 &&
    sourceCellIndices.every((source) => baseCells.includes(source));
  return {
    focusCellIndices: [...listSumCells(sum), ...sourceCellIndices],
    message: {
      headline: addsUpFromBase
        ? `いちばん下の段から順に足すと${left + right}で\n上の${total}になりません`
        : `${left}と${right}を足しても${total}になりません`,
      detail,
    },
  };
}

/** 一言が言う所と直すマスを、同じ違反から選ぶ。今触っているマスの違反を先に言う。 */
export function findNumberPyramidTutorialViolation(
  session: NumberPyramidSession,
): NumberPyramidTutorialViolation | null {
  const { selectedCellIndex } = session;
  const wrongCells = listWrongCells(session).sort(
    (left, right) =>
      Number(right === selectedCellIndex) - Number(left === selectedCellIndex),
  );
  for (const cellIndex of wrongCells) {
    const explanation = explainWrongCell(session, cellIndex);
    if (explanation !== null) {
      return { cellIndex, ...explanation };
    }
  }
  return null;
}

function describeNumberPyramidTutorialViolation(
  _: NumberPyramidTutorialSituation,
  session: NumberPyramidSession,
): TutorialMessage {
  return (
    findNumberPyramidTutorialViolation(session)?.message ?? {
      headline: "決まりに合わないところがあります",
      detail: null,
    }
  );
}

function createRightCellHint(
  session: NumberPyramidSession,
  span: NumberPyramidTutorialSpan,
): NumberPyramidTutorialHint {
  const [total, left, middle] = [span.total, span.left, span.middle].map(
    (cellIndex) => getCell(session, cellIndex),
  );
  return {
    cellIndex: span.right,
    focusCellIndices: listSpanCells(span),
    message: {
      headline: `2段上の${total}から左の${left}を1回と\n真ん中の${middle}を2回引いた数を入れます`,
      detail: null,
    },
  };
}

function createMiddleCellHint(
  session: NumberPyramidSession,
  span: NumberPyramidTutorialSpan,
): NumberPyramidTutorialHint {
  return {
    cellIndex: span.middle,
    focusCellIndices: listSpanCells(span),
    message: describeSpan(
      getCell(session, span.left),
      getCell(session, span.total),
    ),
  };
}

/** 手を離した後に求められたときだけ見せる、次に考える所。 */
export function findNumberPyramidTutorialHint(
  session: NumberPyramidSession,
): NumberPyramidTutorialHint | null {
  const nextCell = releasedCells.find(
    (cellIndex) => !isAnswered(session, cellIndex),
  );
  // 間違った数から考えさせないよう、先に直す。
  const wrongCell = listWrongCells(session).find(
    (cellIndex) => cellIndex !== nextCell,
  );
  if (wrongCell !== undefined) {
    return {
      cellIndex: wrongCell,
      focusCellIndices: [],
      message: {
        headline: "印のマスには別の数が入ります",
        detail: describeCorrection(wrongCell, session),
      },
    };
  }
  switch (nextCell) {
    case guidedSpan.right:
      return createRightCellHint(session, guidedSpan);
    case releasedSpan.middle:
      return createMiddleCellHint(session, releasedSpan);
    case releasedSpan.right:
      return createRightCellHint(session, releasedSpan);
    default:
      return null;
  }
}

/** 手を離した後に入れる、いちばん下の段のマス。左から順に決まる。 */
const releasedCells: readonly number[] = [
  guidedSpan.right,
  releasedSpan.middle,
  releasedSpan.right,
];

export const NUMBER_PYRAMID_TUTORIAL_PROGRESS_STEP_COUNT =
  steps.length + releasedCells.length;

/** 答えと合うかは映さない。全部入れても、決まりに合わないうちは終わりまで進めない。 */
export function getNumberPyramidTutorialProgressRatio(
  { step }: NumberPyramidTutorialSituation,
  session: NumberPyramidSession,
): number {
  const finishedStepCount = step === null ? steps.length : steps.indexOf(step);
  const filledCount = releasedCells.filter(
    (cellIndex) => getCell(session, cellIndex) !== null,
  ).length;
  return (
    Math.min(
      finishedStepCount + filledCount,
      NUMBER_PYRAMID_TUTORIAL_PROGRESS_STEP_COUNT - 1,
    ) / NUMBER_PYRAMID_TUTORIAL_PROGRESS_STEP_COUNT
  );
}

const rules: readonly TutorialRule<NumberPyramidTutorialRuleId>[] = [
  { id: "sum", label: "上のマスにはすぐ下の2マスを足した数を入れます" },
  { id: "distinct", label: "いちばん下の段には全部違う数を入れます" },
];

/** 解き終えたときに振り返る、ルールと考え方。 */
export const NUMBER_PYRAMID_TUTORIAL_RECAP: readonly string[] = [
  ...rules.map(({ label }) => label),
  "左＋真ん中＋真ん中＋右が2段上の数になります",
];

export const numberPyramidTutorial: Tutorial<
  NumberPyramidTutorialRuleId,
  NumberPyramidTutorialStep,
  NumberPyramidSession,
  NumberPyramidTutorialAction
> = {
  intro: {
    purpose: "下の2マスを足した数を\n上のマスに入れていくパズルです",
    goalCaption: "空いたマスに色の付いた数を入れていきます",
  },
  rules,
  steps,
  freePlay: {
    headline: "2段上の8と16から数を考えて\nいちばん下の段の残りに入れます",
    detail: "いちばん下の段を全部埋めると\n上の空いたマスも自動で埋まります",
  },
  completion: {
    home: {
      headline: "完成です",
      detail:
        "問題を解くときは入りそうな数をメモに書けます\n書き方は「遊び方」で見られます",
    },
    play: {
      headline: "完成です",
      detail: "入りそうな数はメモに書けます\n書き方は「遊び方」で見られます",
    },
  },
  start: () => createNumberPyramidSession({ clues }, TUTORIAL_TIME),
  goal: createGoalSession,
  perform: performNumberPyramidTutorialAction,
  describeViolation: describeNumberPyramidTutorialViolation,
};

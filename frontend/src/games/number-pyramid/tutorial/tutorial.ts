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
      detail: "印のマスを選びます",
    },
    selectedMessage: {
      headline: "9と3を足した数を入れます",
      detail: "2桁の数は盤面の下の数字を続けて押します",
    },
    introducedRuleId: "sum",
    cellIndex: sumCell,
    focusCellIndices: [sumCell, 0, 1],
  },
  {
    message: {
      headline: "いちばん下の段には\n1〜9から選んで全部違う数を入れます",
      detail: "印のマスを選んで入る数を考えます",
    },
    selectedMessage: {
      headline: "選んだマスの数は上の2マスに入るので\n2段上の8には2回入ります",
      detail: "3と選んだマス2つ分と右のマスを足すと\n8になります",
    },
    introducedRuleId: "distinct",
    cellIndex: guidedSpan.middle,
    focusCellIndices: [...listSpanCells(guidedSpan), ...baseCells],
  },
];

const sums = listNumberPyramidSums(clues.baseSize);

// 手順の中では時刻を使わないので、いつ始めても同じ盤面になる値にする。
const TUTORIAL_TIME = 0;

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
        headline: `${value}を入れると\n足した数が${totalValue}より大きくなります`,
        detail: step.selectedMessage.detail,
      }
    : {
        headline: `${value}を入れると右のマスは${rightValue}になります`,
        detail: `いちばん下の段に${rightValue}が2つになるので\n別の数を考えます`,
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

/** そのマスに足し込まれる、いちばん下の段のマス。 */
function listBaseCellsUnder(cellIndex: number): number[] {
  const sum = sums.find(({ totalCellIndex }) => totalCellIndex === cellIndex);
  return sum === undefined
    ? [cellIndex]
    : [...new Set(sum.addendCellIndices.flatMap(listBaseCellsUnder))];
}

export type NumberPyramidTutorialViolation = {
  /** 直すマス。 */
  cellIndex: number;
  /** 一言が言う所のマス。 */
  focusCellIndices: readonly number[];
  message: TutorialMessage;
};

/** 一言が言う所と直すマスを、同じ違反から選ぶ。今触っているマスの違反を先に言う。 */
export function findNumberPyramidTutorialViolation(
  session: NumberPyramidSession,
): NumberPyramidTutorialViolation | null {
  const { cells } = getNumberPyramidSessionBoard(session);
  const { mismatchedSums, repeatedBaseCellIndices } =
    findNumberPyramidSessionViolations(session);
  const selected = session.selectedCellIndex;
  const wrongCells = listWrongCells(session).sort(
    (left, right) => Number(right === selected) - Number(left === selected),
  );

  function explain(
    cellIndex: number,
    focusCellIndices: readonly number[],
    headline: string,
  ): NumberPyramidTutorialViolation {
    return {
      cellIndex,
      focusCellIndices,
      message: {
        headline,
        detail:
          cellIndex === selected
            ? "別の数字を押すと数が変わります"
            : "印のマスを選んで\n別の数字を押すと数が変わります",
      },
    };
  }

  const repeatedCell = wrongCells.find((cellIndex) =>
    repeatedBaseCellIndices.includes(cellIndex),
  );
  if (repeatedCell !== undefined) {
    const count = repeatedBaseCellIndices.filter(
      (cellIndex) => cells[cellIndex] === cells[repeatedCell],
    ).length;
    return explain(
      repeatedCell,
      repeatedBaseCellIndices,
      `いちばん下の段に${cells[repeatedCell]}が${count}つあります`,
    );
  }
  for (const cellIndex of wrongCells) {
    const sum = mismatchedSums.find((mismatched) =>
      listSumCells(mismatched).includes(cellIndex),
    );
    if (sum !== undefined) {
      const [left, right] = sum.addendCellIndices;
      return explain(
        cellIndex,
        listSumCells(sum),
        `${cells[left]}と${cells[right]}を足しても${cells[sum.totalCellIndex]}になりません`,
      );
    }
  }
  for (const sum of mismatchedSums) {
    const { totalCellIndex, addendCellIndices } = sum;
    const baseCellIndices = listBaseCellsUnder(totalCellIndex);
    const cellIndex = wrongCells.find((wrong) =>
      baseCellIndices.includes(wrong),
    );
    if (cellIndex !== undefined) {
      const [left, right] = addendCellIndices;
      return explain(
        cellIndex,
        [...listSumCells(sum), ...baseCellIndices],
        `いちばん下の段から足していくと\n${(cells[left] ?? 0) + (cells[right] ?? 0)}になり${cells[totalCellIndex]}と合いません`,
      );
    }
  }
  return null;
}

function describeNumberPyramidTutorialViolation(
  _: NumberPyramidTutorialSituation,
  session: NumberPyramidSession,
): TutorialMessage {
  const violation = findNumberPyramidTutorialViolation(session);
  if (violation === null) {
    throw new RangeError("Number pyramid tutorial has no violation");
  }
  return violation.message;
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
      headline: `${total}から${left}と${middle}と${middle}を引くと\n印のマスの数になります`,
      detail: null,
    },
  };
}

function createMiddleCellHint(
  session: NumberPyramidSession,
  span: NumberPyramidTutorialSpan,
): NumberPyramidTutorialHint {
  const total = getCell(session, span.total);
  return {
    cellIndex: span.middle,
    focusCellIndices: listSpanCells(span),
    message: {
      headline: `印のマスの数は上の2マスに入るので\n2段上の${total}には2回入ります`,
      detail: `${getCell(session, span.left)}と印のマス2つ分と右のマスを足すと\n${total}になります`,
    },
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
        detail:
          session.selectedCellIndex === wrongCell
            ? "別の数字を押すと数が変わります"
            : "印のマスを選んで\n別の数字を押すと数が変わります",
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
  "2段上の数には真ん中のマスの数が2回入ります",
];

export const numberPyramidTutorial: Tutorial<
  NumberPyramidTutorialRuleId,
  NumberPyramidTutorialStep,
  NumberPyramidSession,
  NumberPyramidTutorialAction
> = {
  intro: {
    purpose: "下の2マスを足した数を\n上のマスに入れていくパズルです",
    goalCaption: "色の付いた数を入れていきます",
  },
  rules,
  steps,
  freePlay: {
    headline: "いちばん下の段の残りも埋めます",
    detail: "いちばん下の段を全部埋めると\n上の空いたマスも自動で埋まります",
  },
  completion: {
    home: {
      headline: "完成です",
      detail:
        "本番では入りそうな数をメモに書けます\n書き方は「遊び方」で見られます",
    },
    play: {
      headline: "完成です",
      detail:
        "プレイ中の盤面も同じルールです\nメモの書き方は「遊び方」で見られます",
    },
  },
  start: () => createNumberPyramidSession({ clues }, TUTORIAL_TIME),
  goal: createGoalSession,
  perform: performNumberPyramidTutorialAction,
  describeViolation: describeNumberPyramidTutorialViolation,
};

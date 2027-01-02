import type { HowToPlayExampleArrangement } from "@/components/HowToPlayExamplePanel";
import { parseNumberPyramidBoard } from "@/games/number-pyramid/puzzle/board";
import type { NumberPyramidDigit } from "@/games/number-pyramid/puzzle/number-entry";
import {
  createNumberPyramidFigureSession,
  inputNumberPyramidSessionDigit,
  type NumberPyramidSession,
  selectNumberPyramidSessionCell,
} from "@/games/number-pyramid/session/session";
import type {
  NumberPyramidExampleBoard,
  NumberPyramidExamplePress,
} from "@/games/number-pyramid/ui/NumberPyramidHowToPlayDialog/example-session";

export type NumberPyramidExampleControl = "erase" | "memo";

export type NumberPyramidHowToPlayExample = {
  boards: readonly NumberPyramidExampleBoard[];
  arrangement: HowToPlayExampleArrangement;
  controls: readonly NumberPyramidExampleControl[];
  hints: readonly NumberPyramidExamplePress[];
};

function cell(cellIndex: number): NumberPyramidExamplePress {
  return { kind: "cell", board: 0, cellIndex };
}

function digits(
  ...entered: readonly NumberPyramidDigit[]
): NumberPyramidExamplePress[] {
  return entered.map((digit) => ({ kind: "digit", digit }));
}

// 3マスの盤のマスの番号。
const baseMiddle = 1;
const baseRight = 2;
const upperLeft = 3;
const top = 5;

/** 合わない方は、いちばん下の3マスを全部足した数を、いちばん上に入れている。 */
export const sumRuleExample: NumberPyramidHowToPlayExample = {
  boards: [
    { rows: ["9", "5 4", "4 1 3"], clueRows: [".", "5 4", "4 1 3"] },
    { rows: ["8", "5 4", "4 1 3"], clueRows: [".", "5 4", "4 1 3"] },
  ],
  arrangement: "side-by-side",
  controls: [],
  hints: [cell(top), ...digits(8)],
};

/** 重なる方も、足し算は合っている。 */
export const distinctRuleExample: NumberPyramidHowToPlayExample = {
  boards: [
    { rows: [".", ". .", "4 1 3"], clueRows: [".", ". .", "4 1 ."] },
    { rows: [".", ". .", "4 1 4"], clueRows: [".", ". .", "4 1 ."] },
  ],
  arrangement: "side-by-side",
  controls: [],
  hints: [cell(baseRight), ...digits(4)],
};

export const fillRuleExample: NumberPyramidHowToPlayExample = {
  boards: [{ rows: ["9", ". .", "4 1 ."], clueRows: ["9", ". .", "4 1 ."] }],
  arrangement: "stacked",
  controls: [],
  hints: [cell(baseRight), ...digits(3)],
};

const operationClueRows = ["20", ". 8", "9 . ."] as const;

export const enterOperationExample: NumberPyramidHowToPlayExample = {
  boards: [{ rows: operationClueRows, clueRows: operationClueRows }],
  arrangement: "stacked",
  controls: [],
  hints: [cell(baseMiddle), ...digits(3)],
};

export const multiDigitOperationExample: NumberPyramidHowToPlayExample = {
  boards: [{ rows: operationClueRows, clueRows: operationClueRows }],
  arrangement: "stacked",
  controls: [],
  hints: [cell(upperLeft), ...digits(1, 2)],
};

/** いちばん上が空いているので、上のマスをどの数に変えても、足し算は合わなくならない。 */
const enteredUpperBoard = {
  rows: [".", "12 8", "9 . ."],
  clueRows: [".", ". 8", "9 . ."],
} as const satisfies NumberPyramidExampleBoard;

export const changeOperationExample: NumberPyramidHowToPlayExample = {
  boards: [enteredUpperBoard],
  arrangement: "stacked",
  controls: [],
  hints: [cell(upperLeft), ...digits(5)],
};

export const eraseOperationExample: NumberPyramidHowToPlayExample = {
  boards: [enteredUpperBoard],
  arrangement: "stacked",
  controls: ["erase"],
  hints: [cell(upperLeft), { kind: "erase" }, { kind: "erase" }],
};

export const memoOperationExample: NumberPyramidHowToPlayExample = {
  boards: [{ rows: operationClueRows, clueRows: operationClueRows }],
  arrangement: "stacked",
  controls: ["memo"],
  hints: [
    { kind: "memo" },
    cell(baseMiddle),
    ...digits(2, 3, 2),
    { kind: "memo" },
  ],
};

export const multiDigitMemoOperationExample: NumberPyramidHowToPlayExample = {
  boards: [{ rows: operationClueRows, clueRows: operationClueRows }],
  arrangement: "stacked",
  controls: ["memo"],
  hints: [{ kind: "memo" }, cell(upperLeft), ...digits(1, 2, 1, 3)],
};

const memoBoard = {
  rows: operationClueRows,
  clueRows: operationClueRows,
  memo: { cellIndex: baseMiddle, numbers: [2, 3, 5] },
} as const satisfies NumberPyramidExampleBoard;

export const hiddenMemoOperationExample: NumberPyramidHowToPlayExample = {
  boards: [memoBoard],
  arrangement: "stacked",
  controls: ["erase"],
  hints: [cell(baseMiddle), ...digits(3), { kind: "erase" }],
};

export const eraseMemoOperationExample: NumberPyramidHowToPlayExample = {
  boards: [memoBoard],
  arrangement: "stacked",
  controls: ["erase"],
  hints: [cell(baseMiddle), { kind: "erase" }],
};

// 図の中では時刻を使わないので、いつ描いても同じ盤面になる値にする。
const FIGURE_TIME = 0;

function enter(
  session: NumberPyramidSession,
  cellIndex: number,
  digit: NumberPyramidDigit,
): NumberPyramidSession {
  return inputNumberPyramidSessionDigit(
    selectNumberPyramidSessionCell(session, cellIndex),
    "value",
    digit,
    FIGURE_TIME,
  );
}

/** 足し算と引き算だけで1マスずつ決まる順。いちばん下の段がそろうと、残りは足し算で埋まる。 */
const goalMoves = [
  [4, 8],
  [5, 4],
  [2, 1],
  [3, 4],
] as const satisfies readonly (readonly [number, NumberPyramidDigit])[];

function createGoalFrames(): readonly NumberPyramidSession[] {
  let session = createNumberPyramidFigureSession(
    { clues: parseNumberPyramidBoard([".", "12 .", ". . 5", "5 3 . ."]) },
    FIGURE_TIME,
  );
  const frames = [session];
  for (const [cellIndex, digit] of goalMoves) {
    session = enter(session, cellIndex, digit);
    frames.push(session);
  }
  return frames;
}

/** 始まりの盤面から、1マス入れるごとの姿。最後は、解き終えた盤面。 */
export const goalFrames = createGoalFrames();

export type NumberPyramidCorrectionFlow = {
  frames: readonly NumberPyramidSession[];
  steps: readonly string[];
  caption: string;
};

const flowLower = 0;
const flowOtherLower = 1;
const flowUpper = 2;

const flowStart = selectNumberPyramidSessionCell(
  createNumberPyramidFigureSession(
    { clues: parseNumberPyramidBoard([".", ". ."]) },
    FIGURE_TIME,
  ),
  flowLower,
);
const flowEntered = enter(flowStart, flowLower, 2);
const flowMoved = selectNumberPyramidSessionCell(flowEntered, flowOtherLower);

export const correctionFlows: readonly NumberPyramidCorrectionFlow[] = [
  {
    frames: [flowStart, flowMoved, enter(flowMoved, flowLower, 3)],
    steps: ["2を/入れて/移る", "戻って/3に/変える"],
    caption: "ほかのマスを/選んだ後で/変える",
  },
  {
    frames: [flowStart, flowEntered, enter(flowEntered, flowLower, 3)],
    steps: ["2を/入れる", "3に/変える"],
    caption: "入れてすぐに/変える",
  },
];

// 下の2マスに入れると、上のマスが足し算で埋まって解き終えるので、下の1マスと上のマスに入れる。
const groupStart = enter(flowEntered, flowUpper, 9);
const lowerChanged = enter(groupStart, flowLower, 3);
const bothChanged = enter(lowerChanged, flowUpper, 8);

export const groupedCorrectionFlows: readonly NumberPyramidCorrectionFlow[] = [
  {
    frames: [groupStart, lowerChanged, bothChanged],
    steps: ["下を/3に/変える", "上を/8に/変える"],
    caption: "別々のマスを/続けて/変える",
  },
  {
    frames: [groupStart, bothChanged, enter(bothChanged, flowLower, 4)],
    steps: ["下と/上を/変える", "下を/また/変える"],
    caption: "同じマスを/もう一度/変える",
  },
];

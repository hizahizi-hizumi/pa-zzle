import type { HowToPlayExampleArrangement } from "@/components/HowToPlayExamplePanel";
import type { NanpureDigit } from "@/games/nanpure/puzzle/board";
import {
  type NanpureSession,
  undoNanpureSession,
} from "@/games/nanpure/session/session";
import {
  createNanpureExampleSession,
  getNanpureExampleCellIndex,
  inputNanpureExampleDigit,
  type NanpureExampleRegion,
  type NanpureHowToPlayBoard,
} from "@/games/nanpure/ui/NanpureHowToPlayDialog/example-board";
import type { NanpureExamplePress } from "@/games/nanpure/ui/NanpureHowToPlayDialog/example-group";
import { PLAY_OPERATION_PHRASES } from "@/games/play-vocabulary";

export type NanpureExampleControl = "digits" | "erase" | "notes";

export type NanpureHowToPlayExample = {
  boards: readonly NanpureHowToPlayBoard[];
  arrangement: HowToPlayExampleArrangement;
  controls: readonly NanpureExampleControl[];
  hints: readonly NanpureExamplePress[];
};

export type NanpureHowToPlayFlowFigure = {
  region: NanpureExampleRegion;
  frames: readonly NanpureSession[];
  /** コマの間の操作の名前。`/` の所で行を分ける。 */
  steps: readonly string[];
};

const firstRow: NanpureExampleRegion = {
  row: 0,
  column: 0,
  rowCount: 1,
  columnCount: 9,
};
const firstColumn: NanpureExampleRegion = {
  row: 0,
  column: 0,
  rowCount: 9,
  columnCount: 1,
};
const firstBlock: NanpureExampleRegion = {
  row: 0,
  column: 0,
  rowCount: 3,
  columnCount: 3,
};
const wholeBoard: NanpureExampleRegion = {
  row: 0,
  column: 0,
  rowCount: 9,
  columnCount: 9,
};

function cellAt(
  board: number,
  region: NanpureExampleRegion,
  at: readonly [number, number],
): NanpureExamplePress {
  return {
    kind: "cell",
    board,
    cellIndex: getNanpureExampleCellIndex(region, at),
  };
}

function digit(value: NanpureDigit): NanpureExamplePress {
  return { kind: "digit", digit: value };
}

export const rowRuleExample: NanpureHowToPlayExample = {
  boards: [
    { region: firstRow, rows: ["6 5 +8 7 +2 9 3 +1 4"] },
    { region: firstRow, rows: ["6 5 +8 7 +2 9 3 +1 +6"] },
  ],
  arrangement: "stacked",
  controls: ["digits"],
  hints: [cellAt(0, firstRow, [0, 4]), digit(6)],
};

export const columnRuleExample: NanpureHowToPlayExample = {
  boards: [
    {
      region: firstColumn,
      rows: ["6", "+3", "7", "4", "+5", "1", "+2", "8", "9"],
    },
    {
      region: firstColumn,
      rows: ["6", "+3", "7", "4", "+5", "1", "+2", "8", "+6"],
    },
  ],
  arrangement: "side-by-side",
  controls: ["digits"],
  hints: [cellAt(0, firstColumn, [6, 0]), digit(3)],
};

export const blockRuleExample: NanpureHowToPlayExample = {
  boards: [
    { region: firstBlock, rows: ["6 5 8", "3 +9 1", "+7 2 +4"] },
    { region: firstBlock, rows: ["6 5 8", "3 +9 1", "+7 2 +5"] },
  ],
  arrangement: "side-by-side",
  controls: ["digits"],
  hints: [cellAt(0, firstBlock, [2, 2]), digit(6)],
};

export const givenRuleExample: NanpureHowToPlayExample = {
  boards: [{ region: firstBlock, rows: ["6 +5 8", "3 9 +1", "7 +2 4"] }],
  arrangement: "stacked",
  controls: ["digits"],
  hints: [cellAt(0, firstBlock, [0, 0])],
};

export const enterOperationExample: NanpureHowToPlayExample = {
  boards: [{ region: firstBlock, rows: ["6 5 +8", "3 . 1", "+7 2 4"] }],
  arrangement: "stacked",
  controls: ["digits"],
  hints: [cellAt(0, firstBlock, [1, 1]), digit(9)],
};

/**
 * 入れた数字のマスを選んで、別の数字に入れ替える。入れてある数字は答えと違い、ブロックのもう1つの空きの答えなので、
 * ブロックの中では重ならずに赤い。入れ替える数字は、ブロックで足りない数字のうち、そのマスの答えにする。
 */
export const replaceOperationExample: NanpureHowToPlayExample = {
  boards: [{ region: firstBlock, rows: ["6 5 8", "3 +4 1", "7 2 ."] }],
  arrangement: "stacked",
  controls: ["digits"],
  hints: [cellAt(0, firstBlock, [1, 1]), digit(9)],
};

/**
 * 空きのマスに、答えと違う数字を入れる。入れる数字はブロックのもう1つの空きの答えにし、ブロックの中で重ならないようにして、
 * 赤くなるわけが、答えと違うことだけになるようにする。
 */
export const mistakeAssistExample: NanpureHowToPlayExample = {
  boards: [{ region: firstBlock, rows: ["6 . 8", "3 . 1", "7 2 4"] }],
  arrangement: "stacked",
  controls: ["digits"],
  hints: [cellAt(0, firstBlock, [0, 1]), digit(9)],
};

export const completedDigitAssistExample: NanpureHowToPlayExample = {
  boards: [
    {
      region: wholeBoard,
      rows: [
        ". 5 . . . . . . .",
        ". . . . 5 . . . .",
        ". . . . . . . . 5",
        ". . . . . 5 . . .",
        "5 . . . . . . . .",
        ". . . . . . . . .",
        ". . 5 . . . . . .",
        ". . . . . . . 5 .",
        ". . . 5 . . . . .",
      ],
    },
  ],
  arrangement: "stacked",
  controls: ["digits"],
  hints: [cellAt(0, wholeBoard, [5, 6]), digit(5)],
};

export const eraseOperationExample: NanpureHowToPlayExample = {
  boards: [{ region: firstBlock, rows: ["6 5 8", "3 +9 1", "7 2 +4"] }],
  arrangement: "stacked",
  controls: ["erase"],
  hints: [cellAt(0, firstBlock, [1, 1]), { kind: "erase" }],
};

export const notesOperationExample: NanpureHowToPlayExample = {
  boards: [
    {
      region: firstBlock,
      rows: ["6 . 8", ". 9 .", "7 2 ."],
      notes: [{ at: [0, 1], digits: [1, 3] }],
    },
  ],
  arrangement: "stacked",
  controls: ["notes", "digits"],
  hints: [cellAt(0, firstBlock, [0, 1]), { kind: "notes" }, digit(4), digit(4)],
};

export const notesClearedAssistExample: NanpureHowToPlayExample = {
  boards: [
    {
      region: firstBlock,
      rows: ["6 . 8", ". 9 .", "7 2 ."],
      notes: [
        { at: [0, 1], digits: [1, 5] },
        { at: [1, 0], digits: [3, 5] },
        { at: [1, 2], digits: [1, 4, 5] },
        { at: [2, 2], digits: [4, 5] },
      ],
    },
  ],
  arrangement: "stacked",
  controls: ["digits"],
  hints: [cellAt(0, firstBlock, [0, 1]), digit(5)],
};

export const goalBoard: NanpureHowToPlayBoard = {
  region: wholeBoard,
  rows: [
    "6 . 8 7 . . . 1 .",
    ". 9 . . 5 . . . 8",
    "7 . . 3 . 1 9 . .",
    ". 6 7 . . 5 . 9 .",
    "5 . . . 3 . . . 1",
    ". 3 . 8 . . 5 2 .",
    ". . 5 1 . 3 . . 6",
    "8 . . . 4 . . 5 .",
    ". 1 . . . 8 4 . 2",
  ],
};

const mistakeFlowRegion: NanpureExampleRegion = {
  row: 0,
  column: 1,
  rowCount: 1,
  columnCount: 1,
};
const mistakeFlowCell = getNanpureExampleCellIndex(mistakeFlowRegion, [0, 0]);

function enter(session: NanpureSession, value: NanpureDigit): NanpureSession {
  return inputNanpureExampleDigit(session, mistakeFlowCell, value, false)
    .session;
}

const mistakeFlowStart = createNanpureExampleSession({
  region: mistakeFlowRegion,
  rows: ["."],
});
const mistakeEntered = enter(mistakeFlowStart, 9);

export const mistakeCountFlows = {
  undo: {
    region: mistakeFlowRegion,
    frames: [
      mistakeFlowStart,
      mistakeEntered,
      undoNanpureSession(mistakeEntered),
    ],
    steps: ["9を/入れる", PLAY_OPERATION_PHRASES.undo],
  },
  replace: {
    region: mistakeFlowRegion,
    frames: [mistakeFlowStart, mistakeEntered, enter(mistakeEntered, 5)],
    steps: ["9を/入れる", "5を/入れる"],
  },
} as const satisfies Record<string, NanpureHowToPlayFlowFigure>;

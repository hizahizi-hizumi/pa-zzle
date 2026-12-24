import type {
  FleetPuzzleBoard,
  FleetPuzzleGiven,
  FleetPuzzleLine,
  FleetPuzzleMark,
  FleetPuzzleMarks,
  FleetPuzzlePlacedMark,
} from "@/games/fleet-puzzle/puzzle/board";

export type FleetPuzzleHowToPlayBoard = {
  /**
   * `#` 自分で置いた船・`~` 自分で付けた海・`.` 空白。
   * 最初から見えているマスは `L` 左端・`R` 右端・`T` 上端・`B` 下端・`M` 途中・`O` 1マスの船・`=` 海。
   */
  rows: readonly string[];
  /** 数字を数える船の置き方。渡さなければ `rows` から数える。 */
  clueRows?: readonly string[];
  fleet: readonly number[];
  clueBandShown?: boolean;
};

export type FleetPuzzleExampleMove =
  /** `secondary` は、右クリックで押す手。 */
  | { type: "press"; cellIndices: readonly number[]; secondary?: boolean }
  | { type: "trace"; cellIndices: readonly number[] }
  | { type: "press-line"; line: FleetPuzzleLine };

export type FleetPuzzleHowToPlayExample = FleetPuzzleHowToPlayBoard & {
  /** 手がかりで示す手。 */
  move?: FleetPuzzleExampleMove;
  /** 押すと置く物。渡さなければ船。 */
  selectedMark?: FleetPuzzlePlacedMark;
};

export type FleetPuzzleFigureState = {
  board: FleetPuzzleBoard;
  marks: FleetPuzzleMarks;
};

const givenByNotation: Readonly<Record<string, FleetPuzzleGiven>> = {
  L: "left",
  R: "right",
  T: "top",
  B: "bottom",
  M: "middle",
  O: "single",
  "=": "water",
};

function parseMark(notation: string): FleetPuzzleMark {
  if (notation === ".") {
    return null;
  }
  return notation === "~" || notation === "=" ? "water" : "ship";
}

function countShips(notations: readonly string[]): number {
  return notations.filter((notation) => parseMark(notation) === "ship").length;
}

/** 例では、決まりに反した姿も見せるために、数字と船の一覧の合計が合わない盤面も作る。 */
export function parseFleetPuzzleFigure({
  rows,
  clueRows = rows,
  fleet,
}: FleetPuzzleHowToPlayBoard): FleetPuzzleFigureState {
  const notations = rows.flatMap((row) => Array.from(row));
  const clueNotations = clueRows.map((row) => Array.from(row));
  return {
    board: {
      size: rows.length,
      fleet,
      rowClues: clueNotations.map(countShips),
      columnClues: clueNotations.map((_, column) =>
        countShips(clueNotations.map((row) => row[column] ?? ".")),
      ),
      givens: notations.map((notation) => givenByNotation[notation] ?? null),
    },
    marks: notations.map(parseMark),
  };
}

/** 出題で見る前に答えを見せないよう、問題集のどの盤面（一辺6マス以上）とも、チュートリアルの盤面とも違う盤面にする。 */
export const goalBoard: FleetPuzzleHowToPlayBoard = {
  rows: ["..T..", ".....", ".....", "..=..", "....."],
  clueRows: ["..#.#", "..#..", "#.#.#", ".....", ".##.."],
  fleet: [3, 2, 1, 1, 1],
};

/** 一覧を見せない例で、一覧の違反を起こさないだけの船。 */
const ampleFleet = [3, 3, 2, 2, 2, 1, 1, 1, 1] as const;

export const clueExamples = [
  {
    rows: ["##.", "...", "..#"],
    fleet: ampleFleet,
    clueBandShown: true,
    move: { type: "press", cellIndices: [6] },
  },
  {
    rows: ["##.", "...", "#.#"],
    clueRows: ["##.", "...", "..#"],
    fleet: ampleFleet,
    clueBandShown: true,
  },
] as const satisfies readonly FleetPuzzleHowToPlayExample[];

export const fleetExamples = [
  {
    rows: ["##.", "...", "..#"],
    fleet: [2, 1],
    move: { type: "press", cellIndices: [2] },
  },
  { rows: ["##.", "...", "#.#"], fleet: [2, 1] },
] as const satisfies readonly FleetPuzzleHowToPlayExample[];

export const straightExamples = [
  {
    rows: ["...", "###", "..."],
    fleet: ampleFleet,
    move: { type: "press", cellIndices: [2] },
  },
  { rows: ["##.", ".#.", "..."], fleet: ampleFleet },
] as const satisfies readonly FleetPuzzleHowToPlayExample[];

export const apartExamples = [
  {
    rows: ["##.", "...", "..#"],
    fleet: ampleFleet,
    move: { type: "press", cellIndices: [5] },
  },
  { rows: ["##.", "..#", "..."], fleet: ampleFleet },
] as const satisfies readonly FleetPuzzleHowToPlayExample[];

export const givenExamples = {
  leftEnd: {
    rows: ["...", "L..", "..."],
    clueRows: ["...", "##.", "..."],
    fleet: ampleFleet,
    move: { type: "press", cellIndices: [4] },
  },
  rightEnd: {
    rows: ["...", "..R", "..."],
    clueRows: ["...", ".##", "..."],
    fleet: ampleFleet,
    move: { type: "press", cellIndices: [4] },
  },
  middle: {
    rows: ["...", ".M.", "..."],
    clueRows: ["...", "###", "..."],
    fleet: ampleFleet,
    move: { type: "press", cellIndices: [3, 5] },
  },
  single: { rows: ["...", ".O.", "..."], fleet: ampleFleet },
} as const satisfies Record<string, FleetPuzzleHowToPlayExample>;

export const formingExample: FleetPuzzleHowToPlayExample = {
  rows: ["#..", "...", "..."],
  clueRows: ["##.", "...", "..."],
  fleet: ampleFleet,
  clueBandShown: true,
  move: { type: "press", cellIndices: [1] },
};

/** 数字に届いて船の形が決まらないよう、数字を大きくしておく。 */
const openClueRows = ["###", "###", "###"] as const;

/** 船と海を選んで置く例にも使う。 */
export const blankBoard = {
  rows: ["...", "...", "..."],
  clueRows: openClueRows,
  fleet: ampleFleet,
} as const satisfies FleetPuzzleHowToPlayBoard;

const placedShipBoard = {
  ...blankBoard,
  rows: ["...", ".#.", "..."],
} as const satisfies FleetPuzzleHowToPlayBoard;

const centerCell = 4;

/** 自分で置いた船を押すと、選んでいる物で変わり方が違う。 */
export const pressPlacedShipExamples = {
  ship: {
    ...placedShipBoard,
    move: { type: "press", cellIndices: [centerCell] },
  },
  water: {
    ...placedShipBoard,
    move: { type: "press", cellIndices: [centerCell] },
    selectedMark: "water",
  },
} as const satisfies Record<string, FleetPuzzleHowToPlayExample>;

export const secondaryPressExample: FleetPuzzleHowToPlayExample = {
  ...blankBoard,
  move: { type: "press", cellIndices: [centerCell], secondary: true },
};

/** 船と海を選んで置く例で、手がかりで順に示す、置く所と置く物。 */
export const selectMarkPlacements = [
  { cellIndex: 3, mark: "ship" },
  { cellIndex: centerCell, mark: "water" },
] as const satisfies readonly {
  cellIndex: number;
  mark: FleetPuzzlePlacedMark;
}[];

export const extendExamples = {
  ship: {
    ...blankBoard,
    move: { type: "trace", cellIndices: [3, 4, 5] },
  },
  water: {
    ...blankBoard,
    move: { type: "trace", cellIndices: [3, 4, 5] },
    selectedMark: "water",
  },
} as const satisfies Record<string, FleetPuzzleHowToPlayExample>;

export const eraseExamples = {
  ship: {
    rows: ["...", "###", "..."],
    clueRows: openClueRows,
    fleet: ampleFleet,
    move: { type: "trace", cellIndices: [3, 4, 5] },
  },
  water: {
    rows: ["...", "~~~", "..."],
    clueRows: openClueRows,
    fleet: ampleFleet,
    move: { type: "trace", cellIndices: [3, 4, 5] },
    selectedMark: "water",
  },
} as const satisfies Record<string, FleetPuzzleHowToPlayExample>;

const topRow: FleetPuzzleLine = { axis: "row", index: 0 };

export const lineExamples = [
  {
    rows: ["#..", "...", "..."],
    clueRows: ["#..", "...", "..#"],
    fleet: ampleFleet,
    clueBandShown: true,
    move: { type: "press-line", line: topRow },
  },
  // 押せる「0」を見せないよう、0の行と列は海で埋めておく。
  {
    rows: [".~.", "~~~", ".~."],
    clueRows: ["#..", "...", "..#"],
    fleet: ampleFleet,
    clueBandShown: true,
    move: { type: "press-line", line: topRow },
  },
] as const satisfies readonly FleetPuzzleHowToPlayExample[];

export const retractionCountBoard: FleetPuzzleHowToPlayBoard = {
  rows: ["..", ".."],
  clueRows: ["##", "##"],
  fleet: [2, 1, 1],
};

const upperRightCell = 1;
const lowerLeftCell = 2;

export type FleetPuzzleRetractionCountMove =
  /** `mark` は押すときに選んでいる物。渡さなければ船。 */
  | { type: "press"; cellIndex: number; mark?: FleetPuzzlePlacedMark }
  | { type: "press-line"; line: FleetPuzzleLine }
  | { type: "undo"; count: number }
  | { type: "restart" };

export type FleetPuzzleRetractionCountFlow = {
  /** 渡さなければ `retractionCountBoard`。 */
  board?: FleetPuzzleHowToPlayBoard;
  moves: readonly FleetPuzzleRetractionCountMove[];
  /** 最後のコマから、1つ前のコマと同じ姿へ戻す手。 */
  returnMove?: FleetPuzzleRetractionCountMove;
  caption: string;
};

export const retractionCountOpening: readonly FleetPuzzleRetractionCountMove[] =
  [{ type: "press", cellIndex: upperRightCell }];

/** 斜めの2マスに船を置くとくっついて決まりに反するので、ほかのマスには海を付ける。 */
const pressOtherCell = {
  type: "press",
  cellIndex: lowerLeftCell,
  mark: "water",
} as const satisfies FleetPuzzleRetractionCountMove;

export const retractionCountFlows = [
  {
    moves: [{ type: "press", cellIndex: upperRightCell }],
    caption: "同じマスを/続けて押す",
  },
  {
    moves: [pressOtherCell, { type: "press", cellIndex: upperRightCell }],
    caption: "ほかのマスを/押してから/戻って押す",
  },
  {
    moves: [pressOtherCell, { type: "press", cellIndex: upperRightCell }],
    returnMove: { type: "press", cellIndex: upperRightCell },
    caption: "ほかのマスを/押した後でも/続けて押して/船に戻す",
  },
  {
    board: {
      rows: ["..", ".."],
      clueRows: [".#", "##"],
      fleet: [2, 1],
      clueBandShown: true,
    },
    moves: [
      { type: "press-line", line: topRow },
      { type: "undo", count: 2 },
    ],
    caption: "数字を/押してから/「待った」で消す",
  },
  {
    moves: [{ type: "undo", count: 1 }],
    caption: "置いてすぐ/「待った」",
  },
  {
    moves: [{ type: "restart" }],
    caption: "置いてすぐ/「盤面を戻す」",
  },
] as const satisfies readonly FleetPuzzleRetractionCountFlow[];

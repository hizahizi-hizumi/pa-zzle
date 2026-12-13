import {
  parseReflectionBoard,
  type ReflectionBoard,
} from "@/games/reflection/puzzle/board";
import type { ReflectionEntry } from "@/games/reflection/puzzle/laser";
import type { ReflectionCueTarget } from "@/games/reflection/ui/board/cue";

export type ReflectionHowToPlayExample = {
  solution: ReflectionBoard;
  board: ReflectionBoard;
  visibleEntries?: readonly ReflectionEntry[];
  focusEntry?: ReflectionEntry;
  showsStock: boolean;
  hand: readonly ReflectionCueTarget[];
  completes?: boolean;
};

export type ReflectionHowToPlayExamplePair = readonly [
  ReflectionHowToPlayExample,
  ReflectionHowToPlayExample,
];

const left1: ReflectionEntry = { side: "left", index: 0 };
const left2: ReflectionEntry = { side: "left", index: 1 };
const top2: ReflectionEntry = { side: "top", index: 1 };
const top3: ReflectionEntry = { side: "top", index: 2 };
const right2: ReflectionEntry = { side: "right", index: 1 };

/**
 * 外周の数字の光が合うかや、どう進むかを見せる例。数字を押して、今の盤面での光路を出す手を見せる。
 * 盤面を変える手はピースを選んでから押す2回の手になるので、ルールの例では、合うかを確かめる手（光路を出す）を見せる。
 */
function createLightExample(
  solutionRows: readonly string[],
  boardRows: readonly string[],
  focusEntry: ReflectionEntry,
  visibleEntries: readonly ReflectionEntry[],
): ReflectionHowToPlayExample {
  return {
    solution: parseReflectionBoard(solutionRows),
    board: parseReflectionBoard(boardRows),
    visibleEntries,
    focusEntry,
    showsStock: false,
    hand: [{ type: "clue", entry: focusEntry }],
  };
}

function createPieceExample(
  rows: readonly string[],
  focusEntry: ReflectionEntry,
  visibleEntries: readonly ReflectionEntry[],
): ReflectionHowToPlayExample {
  return createLightExample(rows, rows, focusEntry, visibleEntries);
}

export const countRuleExamples = [
  createLightExample(["./.", "...", "..."], ["./.", "...", "..."], left1, [
    left1,
    top2,
  ]),
  createLightExample(["./.", "...", "..."], ["../", "...", "..."], left1, [
    left1,
    top2,
  ]),
] as const satisfies ReflectionHowToPlayExamplePair;

export const exitRuleExamples = [
  createLightExample(["...", "./.", "..."], ["...", "./.", "..."], left2, [
    left2,
    top2,
  ]),
  createLightExample(["./.", "...", "..."], ["...", "./.", "..."], left2, [
    left2,
    top2,
  ]),
] as const satisfies ReflectionHowToPlayExamplePair;

/**
 * 斜め鏡の例。上2列から入れた光が、中央の右上がりの鏡では左へ、右下がりの鏡では右へ曲がって、3マスで出る。
 * 2つの例の帯の辺をそろえ、横に並べたときに盤面の高さと位置が同じになるよう、どちらも上から入れる。
 */
export const mirrorRuleExamples = [
  createPieceExample(["...", "./.", "..."], top2, [top2, left2]),
  createPieceExample(["...", ".\\.", "..."], top2, [top2, right2]),
] as const satisfies ReflectionHowToPlayExamplePair;

/**
 * 反射鏡の例。左2行から入れた光が、中央では3マスで、2行3列では5マスで戻る。戻る分のマスも数えることを、数の違いで見せる。
 * どの向きの光もはね返すことは、反射鏡の上の数字も描き、押して確かめられるようにする。
 */
export const reflectorRuleExamples = [
  createPieceExample(["...", ".o.", "..."], left2, [left2, top2]),
  createPieceExample(["...", "..o", "..."], left2, [left2, top3]),
] as const satisfies ReflectionHowToPlayExamplePair;

export const doubleMirrorRuleExamples = [
  createPieceExample(["...", ".|.", "..."], left2, [left2]),
  createPieceExample(["...", ".=.", "..."], left2, [left2, right2]),
] as const satisfies ReflectionHowToPlayExamplePair;

export const blackHoleRuleExamples = [
  createPieceExample(["...", ".@.", "..."], left2, [left2, top2]),
  createPieceExample(["...", "..@", "..."], left2, [left2, top3]),
] as const satisfies ReflectionHowToPlayExamplePair;

export const completionRuleExample: ReflectionHowToPlayExample = {
  solution: parseReflectionBoard(["./.", "...", ".@."]),
  board: parseReflectionBoard(["./.", "...", "..."]),
  showsStock: true,
  hand: [
    { type: "stock", piece: "black-hole" },
    { type: "cell", cellIndex: 7 },
  ],
  completes: true,
};

export const placeOperationExample: ReflectionHowToPlayExample = {
  solution: parseReflectionBoard(["/..", "...", "../"]),
  board: parseReflectionBoard(["...", "...", "..."]),
  visibleEntries: [],
  showsStock: true,
  hand: [
    { type: "stock", piece: "slash" },
    { type: "cell", cellIndex: 0 },
    { type: "cell", cellIndex: 8 },
  ],
};

export const moveOperationExample: ReflectionHowToPlayExample = {
  solution: parseReflectionBoard(["/..", "...", "..o"]),
  board: parseReflectionBoard(["/..", "...", "..o"]),
  visibleEntries: [],
  showsStock: false,
  hand: [
    { type: "cell", cellIndex: 0 },
    { type: "cell", cellIndex: 2 },
  ],
};

export const swapOperationExample: ReflectionHowToPlayExample = {
  solution: parseReflectionBoard(["...", "./\\", "..."]),
  board: parseReflectionBoard(["...", "./.", "..."]),
  visibleEntries: [],
  showsStock: true,
  hand: [
    { type: "cell", cellIndex: 4 },
    { type: "stock", piece: "backslash" },
    { type: "cell", cellIndex: 4 },
    { type: "stock", piece: "backslash" },
  ],
};

export const laserOperationExample: ReflectionHowToPlayExample = {
  solution: parseReflectionBoard(["./.", "...", "..."]),
  board: parseReflectionBoard(["../", "...", "..."]),
  focusEntry: left1,
  showsStock: false,
  hand: [{ type: "clue", entry: left1 }],
};

export const goalFigure = {
  solution: parseReflectionBoard([
    ".....",
    ".\\..o",
    ".....",
    "..@./",
    "=....",
  ]),
  order: [17, 6, 19, 9, 20],
} as const;

import type { NurikabeCycleDirection } from "@/games/nurikabe/puzzle/transitions";

export type NurikabeHowToPlayHint =
  | {
      kind: "press";
      cells: readonly number[];
      direction: NurikabeCycleDirection;
    }
  | { kind: "trace"; cells: readonly number[] };

/** `rows` は `parseNurikabePosition` の記法で書く。 */
export type NurikabeHowToPlayExample = {
  rows: readonly string[];
  hint?: NurikabeHowToPlayHint;
};

export type NurikabeHowToPlayExamplePair = readonly [
  NurikabeHowToPlayExample,
  NurikabeHowToPlayExample,
];

function pressOnce(cell: number): NurikabeHowToPlayHint {
  return { kind: "press", cells: [cell], direction: "forward" };
}

export const goalRows = [
  "######",
  "#..#.#",
  "#3#3.#",
  "3#####",
  "..#1#.",
  "#####2",
] as const;

export const islandSizeRuleExamples: NurikabeHowToPlayExamplePair = [
  { rows: ["2+#", "###"], hint: pressOnce(2) },
  { rows: ["3+#", "###"] },
];

export const singleClueRuleExamples: NurikabeHowToPlayExamplePair = [
  { rows: ["1#1", "###"], hint: pressOnce(1) },
  { rows: ["1+1", "###"] },
];

export const numberlessIslandRuleExamples: NurikabeHowToPlayExamplePair = [
  { rows: ["###", "#1#", "###"], hint: pressOnce(0) },
  { rows: ["+##", "#1#", "###"] },
];

export const connectedSeaRuleExamples: NurikabeHowToPlayExamplePair = [
  { rows: ["##2", "1#.", "###"], hint: pressOnce(1) },
  { rows: ["#+2", "1#.", "###"] },
];

// 庭のマスを1つ壁にするだけでは庭も狭くなるので、壁を1つ庭の印に変えてから塗らせて、2×2の四角だけを作る。
export const seaBlockRuleExamples: NurikabeHowToPlayExamplePair = [
  {
    rows: ["3.#", "#.#", "###"],
    hint: { kind: "press", cells: [3, 4], direction: "forward" },
  },
  { rows: ["3.#", ".##", "###"] },
];

export const undecidedMistakeExamples: NurikabeHowToPlayExamplePair = [
  { rows: ["3.#", "..#"], hint: pressOnce(4) },
  { rows: ["3+#", "++#"] },
];

export const clueCellRuleExample: NurikabeHowToPlayExample = {
  rows: [".2."],
  hint: pressOnce(1),
};

export const cycleOperationExample: NurikabeHowToPlayExample = {
  rows: ["...2"],
  hint: { kind: "press", cells: [0, 0, 0], direction: "forward" },
};

export const backwardCycleOperationExample: NurikabeHowToPlayExample = {
  rows: ["...2"],
  hint: { kind: "press", cells: [0, 0, 0], direction: "backward" },
};

export const traceOperationExample: NurikabeHowToPlayExample = {
  rows: ["..+.", "3..."],
  hint: { kind: "trace", cells: [0, 1, 2, 3] },
};

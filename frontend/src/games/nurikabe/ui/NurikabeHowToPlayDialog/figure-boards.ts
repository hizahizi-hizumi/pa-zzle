import type { PressButton } from "@/games/press-button";

export type NurikabeHowToPlayHint =
  | {
      kind: "press";
      cells: readonly number[];
      button: PressButton;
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

function pressInOrder(...cells: readonly number[]): NurikabeHowToPlayHint {
  return { kind: "press", cells, button: "primary" };
}

export const goalRows = [
  "######",
  "#..#.#",
  "#3#3.#",
  "3#####",
  "..#1#.",
  "#####2",
] as const;

// 切り替えの無いルールの例では、押しても庭の印を付けられず、合う形を1つのルールだけに反する形へは変えられないので、合わない形のほうに、合う形へ直す手がかりを付ける。
export const islandSizeRuleExamples: NurikabeHowToPlayExamplePair = [
  { rows: ["2+#", "###"] },
  { rows: ["3+#", "###"], hint: pressInOrder(2) },
];

export const singleClueRuleExamples: NurikabeHowToPlayExamplePair = [
  { rows: ["1#1", "###"] },
  { rows: ["1+1", "###"], hint: pressInOrder(1, 1) },
];

export const numberlessIslandRuleExamples: NurikabeHowToPlayExamplePair = [
  { rows: ["###", "#1#", "###"] },
  { rows: ["+##", "#1#", "###"], hint: pressInOrder(0, 0) },
];

export const connectedSeaRuleExamples: NurikabeHowToPlayExamplePair = [
  { rows: ["##2", "1#.", "###"] },
  { rows: ["#+2", "1#.", "###"], hint: pressInOrder(1, 1) },
];

export const seaBlockRuleExamples: NurikabeHowToPlayExamplePair = [
  { rows: ["3.#", "#.#", "###"] },
  { rows: ["3.#", ".##", "###"], hint: pressInOrder(4, 3) },
];

export const undecidedMistakeExamples: NurikabeHowToPlayExamplePair = [
  { rows: ["3.#", "..#"], hint: pressInOrder(4) },
  { rows: ["3+#", "++#"] },
];

export const clueCellRuleExample: NurikabeHowToPlayExample = {
  rows: [".2."],
  hint: pressInOrder(1),
};

export const alternationOperationExample: NurikabeHowToPlayExample = {
  rows: ["...2"],
  hint: { kind: "press", cells: [0, 0], button: "primary" },
};

export const secondaryAlternationOperationExample: NurikabeHowToPlayExample = {
  rows: ["...2"],
  hint: { kind: "press", cells: [0, 0], button: "secondary" },
};

export const islandInputOperationExample: NurikabeHowToPlayExample = {
  rows: ["3..#"],
  hint: pressInOrder(1),
};

export const traceOperationExample: NurikabeHowToPlayExample = {
  rows: ["..+.", "3..."],
  hint: { kind: "trace", cells: [0, 1, 2, 3] },
};

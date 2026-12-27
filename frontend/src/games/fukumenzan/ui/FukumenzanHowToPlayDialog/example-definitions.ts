import { fukumenzanGuideExampleProblems } from "@/games/fukumenzan/problem/guide-examples";
import type { FukumenzanProblem } from "@/games/fukumenzan/problem/problem";
import type { FukumenzanDigit } from "@/games/fukumenzan/puzzle/state";

export const howToPlayProblem = fukumenzanGuideExampleProblems.howToPlay;

export const carryTwoProblem = fukumenzanGuideExampleProblems.carryTwo;

export type FukumenzanLetterDigits = Readonly<
  Partial<Record<string, FukumenzanDigit>>
>;

export type FukumenzanExampleTarget =
  | { kind: "letter"; letter: string }
  | { kind: "card"; digit: FukumenzanDigit }
  | { kind: "notes" };

export type FukumenzanExampleMove =
  | {
      gesture: "tap-or-drag" | "drag" | "toggle";
      from: FukumenzanExampleTarget;
      to: FukumenzanExampleTarget;
    }
  | {
      gesture: "press";
      from: FukumenzanExampleTarget;
    };

export type FukumenzanExampleVerdict = "leading-zero" | "sum";

export type FukumenzanHowToPlayExample = {
  problem?: FukumenzanProblem;
  placed: FukumenzanLetterDigits;
  candidates?: Readonly<Partial<Record<string, readonly FukumenzanDigit[]>>>;
  // 例の操作で札が元の場所に戻る場合も、その札を一覧に含める。
  shownDigits: readonly FukumenzanDigit[];
  notesToggle?: boolean;
  moves: readonly FukumenzanExampleMove[];
  verdict?: FukumenzanExampleVerdict;
  outcomes?: readonly (string | null)[];
  carrySum?: boolean;
};

const highCards = [5, 6, 7, 8, 9] as const satisfies FukumenzanDigit[];

function letter(text: string): FukumenzanExampleTarget {
  return { kind: "letter", letter: text };
}

function card(digit: FukumenzanDigit): FukumenzanExampleTarget {
  return { kind: "card", digit };
}

export function getExampleProblem(
  example: Pick<FukumenzanHowToPlayExample, "problem">,
): FukumenzanProblem {
  return example.problem ?? howToPlayProblem;
}

export const goalSteps: readonly {
  letter: string;
  digit: FukumenzanDigit;
}[] = [
  { letter: "D", digit: 8 },
  { letter: "E", digit: 2 },
  { letter: "U", digit: 0 },
  { letter: "R", digit: 9 },
  { letter: "M", digit: 1 },
];

export const sameLetterRuleExample: FukumenzanHowToPlayExample = {
  placed: {},
  shownDigits: highCards,
  moves: [{ gesture: "tap-or-drag", from: card(8), to: letter("D") }],
  outcomes: [null, "4つの D に 8 が入る"],
};

export const differentLetterRuleExample: FukumenzanHowToPlayExample = {
  placed: { D: 8 },
  shownDigits: highCards,
  moves: [{ gesture: "drag", from: letter("D"), to: letter("E") }],
  outcomes: [null, "8 が E へ移り D が空く"],
};

export const leadingZeroRuleExamples = [
  {
    placed: { M: 1, D: 8 },
    shownDigits: [0, 1, 2, 8, 9],
    moves: [{ gesture: "tap-or-drag", from: card(9), to: letter("D") }],
    verdict: "leading-zero",
  },
  {
    placed: { M: 1, D: 0 },
    shownDigits: [],
    moves: [],
    verdict: "leading-zero",
  },
] as const satisfies readonly FukumenzanHowToPlayExample[];

// Mを最初から埋めると解けた盤面になり、例を操作できなくなる。
export const sumRuleExamples = [
  {
    placed: { D: 8, E: 2, U: 0, R: 9 },
    shownDigits: [0, 1, 2, 7, 8, 9],
    moves: [{ gesture: "tap-or-drag", from: card(7), to: letter("R") }],
    verdict: "sum",
  },
  {
    placed: { D: 8, E: 2, U: 0, R: 7 },
    shownDigits: [],
    moves: [],
    verdict: "sum",
  },
] as const satisfies readonly FukumenzanHowToPlayExample[];

export const carryTwoRuleExample: FukumenzanHowToPlayExample = {
  problem: carryTwoProblem,
  placed: { J: 8, A: 9, N: 5 },
  shownDigits: [1, 2, 5, 8, 9],
  moves: [{ gesture: "tap-or-drag", from: card(1), to: letter("F") }],
  carrySum: true,
};

export const miscalculationLineRuleExample: FukumenzanHowToPlayExample = {
  placed: { R: 7, D: 8, E: 2 },
  shownDigits: [0, 1, 2, 7, 8],
  moves: [{ gesture: "tap-or-drag", from: card(0), to: letter("U") }],
  outcomes: ["一の位が空いていて線が出ない", "十の位の答えの下に線が出る"],
};

export const placeOperationExample: FukumenzanHowToPlayExample = {
  placed: {},
  shownDigits: highCards,
  moves: [{ gesture: "tap-or-drag", from: card(8), to: letter("D") }],
};

export const replaceOperationExample: FukumenzanHowToPlayExample = {
  placed: { D: 6 },
  shownDigits: highCards,
  moves: [{ gesture: "tap-or-drag", from: card(8), to: letter("D") }],
};

export const moveOperationExample: FukumenzanHowToPlayExample = {
  placed: { U: 8 },
  shownDigits: highCards,
  moves: [{ gesture: "drag", from: letter("U"), to: letter("D") }],
};

export const candidateOperationExample: FukumenzanHowToPlayExample = {
  placed: {},
  shownDigits: highCards,
  notesToggle: true,
  moves: [
    { gesture: "press", from: { kind: "notes" } },
    { gesture: "toggle", from: letter("U"), to: card(5) },
  ],
};

export const usedCandidateOperationExample: FukumenzanHowToPlayExample = {
  placed: { D: 8 },
  candidates: { U: [2, 8] },
  shownDigits: [0, 1, 2, 8, 9],
  notesToggle: true,
  moves: [
    { gesture: "press", from: { kind: "notes" } },
    { gesture: "toggle", from: letter("U"), to: card(8) },
  ],
};

export const returnOperationExample: FukumenzanHowToPlayExample = {
  placed: { D: 8 },
  shownDigits: highCards,
  moves: [{ gesture: "tap-or-drag", from: letter("D"), to: card(8) }],
};

export const candidateFigure = {
  placed: { D: 8 },
  candidates: { U: [0, 2, 8] },
} as const satisfies Pick<FukumenzanHowToPlayExample, "placed" | "candidates">;

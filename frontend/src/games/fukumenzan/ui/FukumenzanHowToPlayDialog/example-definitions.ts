import { fukumenzanGuideExampleProblems } from "@/games/fukumenzan/problem/guide-examples";
import type { FukumenzanProblem } from "@/games/fukumenzan/problem/problem";
import type { FukumenzanDigit } from "@/games/fukumenzan/puzzle/state";

export const howToPlayProblem = fukumenzanGuideExampleProblems.howToPlay;

export const carryTwoProblem = fukumenzanGuideExampleProblems.carryTwo;

export type FukumenzanLetterDigits = Readonly<
  Partial<Record<string, FukumenzanDigit>>
>;

/** 押す所。`card` は札か、札が文字に入っているならその札の空いた場所。`notes` はメモの切り替え。 */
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
  /**
   * 例で見せる札。例の手に要る札と、例の手で元の所へ戻りうる札（最初から文字に入っている札）を必ず入れる。
   * 空なら札の並びを描かない（できない形の例）。
   */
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

/** ゴールの盤面で札を入れていく順。筆算を確かめる順に、一の位の文字から入れる。 */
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

/**
 * 先頭の0のルールの、できる形とできない形。できる形は先頭の M と D に 1 と 8 を入れた形で、D に 1〜9 の札（9）を入れ替える
 * 手を示し、入れ替えてもできるままであることを見せる。手がかりで 0 を示すと、できる形に 0 を入れてよいと読まれるため。
 * D の 8 が元の所へ戻るので、札に 8 を入れる。0 の札も並べ、D に入れるとできない形になることを触って確かめられるようにする。
 * できない形は、できる形の D に 0 を入れた形で、札の並びを描かない。
 */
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

/**
 * 足し算のルールの、一の位と十の位が合う形と、十の位が合わない形。合う形は 198 + 882 の下2桁で、R に 7 を入れる手を示す。
 * R の 9 が元の所へ戻るので、札に 9 を入れる。空いた M に入れる札 1 も見せ、なぜ M に入れられないかで迷わせない
 * （M に 1 を入れると解ける）。M を最初から埋めると、合う形は解けた盤面になり触れなくなる。
 * できない形は、その手を打った後の形で、札の並びを描かない。
 */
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

/** 札と文字をどちらの順で押しても、札を文字へ運んでも、札が入る。始まりの盤面が同じ手を、1つの例で見せる。 */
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

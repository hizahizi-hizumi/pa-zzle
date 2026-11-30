import { fukumenzanGuideExampleProblems } from "@/games/fukumenzan/problem/guide-examples";
import type { FukumenzanProblem } from "@/games/fukumenzan/problem/problem";
import type { FukumenzanDigit } from "@/games/fukumenzan/puzzle/state";

/** 遊び方の例と図の式。答えは 198 + 882 = 1080。 */
export const howToPlayProblem = fukumenzanGuideExampleProblems.howToPlay;

/** 3つの数の足し算の例の式。答えは 18 + 89 + 88 = 195。 */
export const carryTwoProblem = fukumenzanGuideExampleProblems.carryTwo;

/** 文字ごとの数字。書かない文字は空。 */
export type FukumenzanLetterDigits = Readonly<
  Partial<Record<string, FukumenzanDigit>>
>;

/** 押す所。`card` は札か、札が文字に入っているならその札の空いた場所。`notes` はメモの切り替え。 */
export type FukumenzanExampleTarget =
  | { kind: "letter"; letter: string }
  | { kind: "card"; digit: FukumenzanDigit }
  | { kind: "notes" };

/**
 * 例が見せる1手の、押す所の順。
 * - `tap-or-drag`: 1つ目を押してから2つ目を押すか、1つ目から2つ目へ運ぶ。押して選んでも、運び始めても2つ目を示す。
 * - `tap`: 1つ目を押してから2つ目を押す。1つ目が運べない物（空の文字）の手に使う。
 * - `toggle`: 1つ目を押してから2つ目を押す。2つ目は押すたびに付け外しするので、1つ目を選んでいる間は2つ目を示し続ける。
 * - `select`: 1つ目を押して選ぶ。
 * - `deselect`: 選んでいる1つ目をもう一度押して、選ぶのをやめる。
 * - `press`: メモの切り替えを押してオンにする。
 */
export type FukumenzanExampleMove =
  | {
      gesture: "tap-or-drag" | "tap" | "toggle";
      from: FukumenzanExampleTarget;
      to: FukumenzanExampleTarget;
    }
  | {
      gesture: "select" | "deselect" | "press";
      from: FukumenzanExampleTarget;
    };

/** 例の図の下に添える判定。`leading-zero` は先頭の0のルール、`sum` は足し算のルール。 */
export type FukumenzanExampleVerdict = "leading-zero" | "sum";

export type FukumenzanHowToPlayExample = {
  /** 例の式。渡さなければ `howToPlayProblem`。 */
  problem?: FukumenzanProblem;
  placed: FukumenzanLetterDigits;
  crossed?: Readonly<Partial<Record<string, readonly FukumenzanDigit[]>>>;
  /**
   * 例で見せる札。例の手に要る札と、例の手で元の所へ戻りうる札（最初から文字に入っている札）を必ず入れる。
   * 空なら札の並びを描かない（できない形の例）。
   */
  shownDigits: readonly FukumenzanDigit[];
  /** メモの切り替えを例に置くか。 */
  notesToggle?: boolean;
  /** 押す所の手がかりで、この順に見せる手。できない形の例には手がかりを付けないので、空にする。 */
  moves: readonly FukumenzanExampleMove[];
  verdict?: FukumenzanExampleVerdict;
  /** 判定の代わりに例の下に出す、手を打ち終えた数ごとの起きたこと。`null` の所では何も出さない。 */
  outcomes?: readonly (string | null)[];
  /** 判定の代わりに、どの手を打っても今の盤面の桁の足し算を例の下に出す（`describeCarrySum`）。 */
  carrySum?: boolean;
};

const highCards = [5, 6, 7, 8, 9] as const satisfies FukumenzanDigit[];
const allCards = [
  0,
  1,
  2,
  3,
  4,
  ...highCards,
] as const satisfies FukumenzanDigit[];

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

/** 空の式の D へ 8 を入れると、D の全部の場所に入る。 */
export const sameLetterRuleExample: FukumenzanHowToPlayExample = {
  placed: {},
  shownDigits: highCards,
  moves: [{ gesture: "tap-or-drag", from: card(8), to: letter("D") }],
  outcomes: [null, "4つの D に 8 が入る"],
};

/** D の 8 を E へ移すと D が空く。同じ札は2つの文字に入らない。 */
export const differentLetterRuleExample: FukumenzanHowToPlayExample = {
  placed: { D: 8 },
  shownDigits: highCards,
  moves: [{ gesture: "tap-or-drag", from: letter("D"), to: letter("E") }],
  outcomes: [null, "8 が E へ移り D が空く"],
};

/**
 * 先頭の0のルールの、できる形とできない形。できる形は先頭の M と D に 1 と 8 を入れた形で、D に 0 を入れる手を示す。
 * D の 8 が元の所へ戻るので、札に 8 を入れる。できない形は、その手を打った後の形で、札の並びを描かない。
 */
export const leadingZeroRuleExamples = [
  {
    placed: { M: 1, D: 8 },
    shownDigits: [0, 1, 2, 8, 9],
    moves: [{ gesture: "tap-or-drag", from: card(0), to: letter("D") }],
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

/**
 * 3つの数の足し算で、一の位の和 25 から十の位へ2繰り上がる。F に 1 を入れると十の位が 1 + 8 + 8 + 2 = 19 で合い、解ける。
 * 違う札を入れても、その十の位の足し算を例の下に出す。
 */
export const carryTwoRuleExample: FukumenzanHowToPlayExample = {
  problem: carryTwoProblem,
  placed: { J: 8, A: 9, N: 5 },
  shownDigits: [1, 2, 5, 8, 9],
  moves: [{ gesture: "tap-or-drag", from: card(1), to: letter("F") }],
  carrySum: true,
};

/** 十の位は合わないが一の位の U が空いていて線が出ない形。U に 0 を入れると一の位から続けて埋まり、十の位に線が出る。 */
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

/** 札の入った文字へ別の札を入れる。 */
export const replaceOperationExample: FukumenzanHowToPlayExample = {
  placed: { D: 6 },
  shownDigits: highCards,
  moves: [{ gesture: "tap-or-drag", from: card(8), to: letter("D") }],
};

/** 札の入った文字を押してから別の文字を押すか、別の文字へ運んで、札を移す。 */
export const moveOperationExample: FukumenzanHowToPlayExample = {
  placed: { U: 8 },
  shownDigits: highCards,
  moves: [{ gesture: "tap-or-drag", from: letter("U"), to: letter("D") }],
};

/** メモをオンにしてから、文字を押して札を押し、× を付け外しする。 */
export const crossOperationExample: FukumenzanHowToPlayExample = {
  placed: {},
  shownDigits: highCards,
  notesToggle: true,
  moves: [
    { gesture: "press", from: { kind: "notes" } },
    { gesture: "toggle", from: letter("U"), to: card(5) },
  ],
};

/** × を付けた U を押して選ぶと札に × が出て、U をもう一度押すと選ぶのをやめて × が消える。 */
export const crossShownOperationExample: FukumenzanHowToPlayExample = {
  placed: {},
  crossed: { U: [5, 6, 7] },
  shownDigits: allCards,
  moves: [
    { gesture: "select", from: letter("U") },
    { gesture: "deselect", from: letter("U") },
  ],
};

/** メモがオフなら、U に × を付けた 8 も、U を押してから 8 を押すと入る。 */
export const crossedCardPlaceOperationExample: FukumenzanHowToPlayExample = {
  placed: {},
  crossed: { U: [8] },
  shownDigits: highCards,
  moves: [{ gesture: "tap", from: letter("U"), to: card(8) }],
};

/** 札の入った文字を押してから列の空いた場所を押すか、札の並びへ運んで、札を列へ戻す。 */
export const returnOperationExample: FukumenzanHowToPlayExample = {
  placed: { D: 8 },
  shownDigits: highCards,
  moves: [{ gesture: "tap-or-drag", from: letter("D"), to: card(8) }],
};

/**
 * × の跡の図。D に 8 を入れ、U を選んで 2〜7 と 9 に × を付けた式。U の右上の丸は、× の付いていない 0・1・8 の3。
 * D に入った 8 も、U に × を付けていないので数に入る。
 */
export const candidateCountFigure = {
  placed: { D: 8 },
  crossed: { U: [2, 3, 4, 5, 6, 7, 9] },
} as const satisfies Pick<FukumenzanHowToPlayExample, "placed" | "crossed">;

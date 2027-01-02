import type { MatchstickMoveLimit } from "@/games/matchstick/puzzle/moves";

export type MatchstickGuideExample = {
  startEquation: string;
  answerEquation: string;
  moveLimit: MatchstickMoveLimit;
};

/** チュートリアルと遊び方で見せる式。どれも、答えが1つだけの短い式。 */
export const matchstickGuideExamples = {
  /** 1本目で数字と「−」が変わり、2本目は「＝」の棒だけで直る。 */
  tutorial: { startEquation: "8-4=2", answerEquation: "6=4+2", moveLimit: 2 },
  goal: { startEquation: "9-1=5", answerEquation: "6-1=5", moveLimit: 1 },
  change: { startEquation: "5+3=7", answerEquation: "5+2=7", moveLimit: 1 },
  limit: { startEquation: "2-2=5", answerEquation: "2+2=4", moveLimit: 2 },
  plus: { startEquation: "1-4=6", answerEquation: "1+4=5", moveLimit: 1 },
  /** 「−」に足して「＝」にし、「＝」の場所が変わる。 */
  equals: { startEquation: "1-6=5", answerEquation: "1=6-5", moveLimit: 1 },
  replace: { startEquation: "3+4=5", answerEquation: "9-4=5", moveLimit: 1 },
  putBack: { startEquation: "2-5=3", answerEquation: "2=5-3", moveLimit: 1 },
} as const satisfies Record<string, MatchstickGuideExample>;

/** 遊び方で、本数を使い切って外した姿から始める例の、その姿の式。 */
export const matchstickMisplacedEquations = {
  /** 正しい棒を、違う場所へ動かした。 */
  replace: "3-4=6",
  /** 動かさなくてよい棒を動かした。 */
  putBack: "2-5=5",
} as const;

/** 遊び方で、計算が合って見えても完成しない例として見せる式。問題にはならない式なので、問題集とは重ならない。 */
export const matchstickIncompleteEquations = {
  twoEquals: "3=3=3",
  leadingZero: "05+3=8",
} as const;

/**
 * 問題集に入れない式。問題集を公開した後に例を変えると、問題集の中身と図鑑の番号が変わるので、
 * 見せている例のほかに、例を替えるときに使える式も入れておく。
 */
export const matchstickReservedExamples: readonly MatchstickGuideExample[] = [
  ...Object.values(matchstickGuideExamples),
  // 1つの数字の中だけが変わる。
  { startEquation: "4-1=5", answerEquation: "4-1=3", moveLimit: 1 },
  // 1本で2つの数字が変わる。
  { startEquation: "1+9=5", answerEquation: "1+5=6", moveLimit: 1 },
  // 「−」に足して「＋」にする。
  { startEquation: "2-4=8", answerEquation: "2+4=6", moveLimit: 1 },
  // 「−」に足して「＝」にし、「＝」の場所が変わる。
  // 2本を動かす。
  { startEquation: "5+5=2", answerEquation: "5-5=0", moveLimit: 2 },
  { startEquation: "2+1=1", answerEquation: "2=1+1", moveLimit: 2 },
  { startEquation: "2-4=3", answerEquation: "2=4-2", moveLimit: 2 },
  { startEquation: "4-3=7", answerEquation: "4=3+1", moveLimit: 2 },
  { startEquation: "7+1=2", answerEquation: "7-1=6", moveLimit: 2 },
  // 答えを見た人がいる式。
  { startEquation: "9-2=8", answerEquation: "8-2=6", moveLimit: 1 },
  { startEquation: "4-6=2", answerEquation: "4=6-2", moveLimit: 1 },
  { startEquation: "3+3=9", answerEquation: "3+3=6", moveLimit: 1 },
  { startEquation: "5+6=5", answerEquation: "5+0=5", moveLimit: 1 },
  { startEquation: "8-2=4", answerEquation: "6=2+4", moveLimit: 2 },
  { startEquation: "8-5=4", answerEquation: "9=5+4", moveLimit: 2 },
];

import type { MatchstickMoveLimit } from "@/games/matchstick/puzzle/moves";

export type MatchstickGuideExample = {
  startEquation: string;
  answerEquation: string;
  moveLimit: MatchstickMoveLimit;
};

/** チュートリアルと遊び方で見せる式。どれも、答えが1つだけの短い式。 */
export const matchstickGuideExamples = {
  tutorial: { startEquation: "7+1=2", answerEquation: "7-1=6", moveLimit: 2 },
  goal: { startEquation: "9-1=5", answerEquation: "6-1=5", moveLimit: 1 },
  change: { startEquation: "5+3=7", answerEquation: "5+2=7", moveLimit: 1 },
  /** 「＋」と「＝」が入れ替わり、「＝」の場所が変わる。 */
  limit: { startEquation: "2+1=1", answerEquation: "2=1+1", moveLimit: 2 },
} as const satisfies Record<string, MatchstickGuideExample>;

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
  // 「＋」から取って、数字に足す。
  { startEquation: "3+4=5", answerEquation: "9-4=5", moveLimit: 1 },
  // 「−」に足して「＋」にする。
  { startEquation: "1-4=6", answerEquation: "1+4=5", moveLimit: 1 },
  { startEquation: "2-4=8", answerEquation: "2+4=6", moveLimit: 1 },
  // 「−」に足して「＝」にし、「＝」の場所が変わる。
  { startEquation: "1-6=5", answerEquation: "1=6-5", moveLimit: 1 },
  { startEquation: "2-5=3", answerEquation: "2=5-3", moveLimit: 1 },
  // 2本を動かす。
  { startEquation: "2-2=5", answerEquation: "2+2=4", moveLimit: 2 },
  { startEquation: "2-4=3", answerEquation: "2=4-2", moveLimit: 2 },
  { startEquation: "4-3=7", answerEquation: "4=3+1", moveLimit: 2 },
  // 答えを見た人がいる式。
  { startEquation: "9-2=8", answerEquation: "8-2=6", moveLimit: 1 },
  { startEquation: "4-6=2", answerEquation: "4=6-2", moveLimit: 1 },
  { startEquation: "3+3=9", answerEquation: "3+3=6", moveLimit: 1 },
  { startEquation: "5+6=5", answerEquation: "5+0=5", moveLimit: 1 },
  { startEquation: "8-2=4", answerEquation: "6=2+4", moveLimit: 2 },
  { startEquation: "8-5=4", answerEquation: "9=5+4", moveLimit: 2 },
];

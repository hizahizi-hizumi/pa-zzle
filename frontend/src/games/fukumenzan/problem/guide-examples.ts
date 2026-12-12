import type { FukumenzanProblem } from "@/games/fukumenzan/problem/problem";

/**
 * 遊び方とチュートリアルで見せる式。答えまで見せるので、問題集には同じ問題（`getFukumenzanSameProblemKey`）を入れない。
 * - `howToPlay` は 198 + 882 = 1080 で解ける。
 * - `carryTwo` は 18 + 89 + 88 = 195 で解け、一の位の和が 25 で十の位へ2繰り上がる。
 * - `tutorial` は 8841 + 1641 = 10482 で解ける。
 */
export const fukumenzanGuideExampleProblems = {
  howToPlay: { addends: ["MRD", "DDE"], result: "MUDU" },
  carryTwo: { addends: ["FJ", "JA", "JJ"], result: "FAN" },
  tutorial: { addends: ["YYAT", "TEAT"], result: "TMAYU" },
} as const satisfies Record<string, FukumenzanProblem>;

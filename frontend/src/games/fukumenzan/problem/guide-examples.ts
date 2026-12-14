import type { FukumenzanProblem } from "@/games/fukumenzan/problem/problem";

// 答えを見せるため、同じ問題は問題集から除く。carryTwoは一の位から2繰り上がる例。
export const fukumenzanGuideExampleProblems = {
  howToPlay: { addends: ["MRD", "DDE"], result: "MUDU" },
  carryTwo: { addends: ["FJ", "JA", "JJ"], result: "FAN" },
  tutorial: { addends: ["YYAT", "TEAT"], result: "TMAYU" },
} as const satisfies Record<string, FukumenzanProblem>;

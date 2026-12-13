import type { FukumenzanProblem } from "@/games/fukumenzan/problem/problem";

export const fukumenzanGuideExampleProblems = {
  howToPlay: { addends: ["MRD", "DDE"], result: "MUDU" },
  carryTwo: { addends: ["FJ", "JA", "JJ"], result: "FAN" },
  tutorial: { addends: ["YYAT", "TEAT"], result: "TMAYU" },
} as const satisfies Record<string, FukumenzanProblem>;

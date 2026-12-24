import type { Make24Problem } from "@/games/make-24/problem/problem";

// 作り方を見せるので、同じ組は問題集に入れない。
export const make24GuideExampleProblems = {
  tutorial: { numbers: [1, 2, 4, 10] },
  goal: { numbers: [1, 7, 8, 12] },
  target: { numbers: [1, 1, 3, 8] },
  precedence: { numbers: [2, 3, 5, 6] },
  parentheses: { numbers: [4, 5, 5, 5] },
  fraction: { numbers: [2, 4, 4, 12] },
  zero: { numbers: [3, 5, 5, 8] },
  write: { numbers: [1, 3, 8, 12] },
} as const satisfies Record<string, Make24Problem>;

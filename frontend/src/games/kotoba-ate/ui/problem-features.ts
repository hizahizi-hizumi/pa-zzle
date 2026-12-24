import type { ProblemFeature } from "@/components/problem-features";
import type { KotobaAteProblemFeatures } from "@/games/kotoba-ate/problem/problem-pool";

export function formatKotobaAteProblemFeatures({
  wordLength,
}: KotobaAteProblemFeatures): ProblemFeature[] {
  return [{ label: "言葉の長さ", value: `${wordLength}文字` }];
}

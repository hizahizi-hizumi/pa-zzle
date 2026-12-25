import type { ProblemFeature } from "@/components/problem-features";
import type { KotobaAteProblemFeatures } from "@/games/kotoba-ate/problem/problem-pool";

export function formatKotobaAteProblemFeatures({
  openedIndex,
  openedKana,
}: KotobaAteProblemFeatures): ProblemFeature[] {
  return [
    {
      label: "開いている文字",
      value: `${openedIndex + 1}文字目の「${openedKana}」`,
    },
  ];
}

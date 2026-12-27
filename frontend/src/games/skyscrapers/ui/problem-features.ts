import {
  formatProblemFeatures,
  type ProblemFeature,
  type ProblemFeatureAxisDisplay,
} from "@/components/problem-features";
import {
  type SkyscrapersProblemFeatureAxisId,
  type SkyscrapersProblemFeatures,
  skyscrapersProblemFeatureAxes,
} from "@/games/skyscrapers/problem/problem-pool";

export const skyscrapersProblemFeatureAxisDisplays = {
  "board-size": {
    label: "盤面",
    valueFormat: { kind: "square-board-size" },
  },
  "clue-count": {
    label: "外の数字",
    valueFormat: { kind: "count", unit: "個", rangeWidth: 2 },
  },
  "one-clue-count": {
    label: "「1」の数字",
    valueFormat: { kind: "count", unit: "個" },
  },
} as const satisfies Record<
  SkyscrapersProblemFeatureAxisId,
  ProblemFeatureAxisDisplay
>;

export function formatSkyscrapersProblemFeatures(
  features: SkyscrapersProblemFeatures,
): ProblemFeature[] {
  return formatProblemFeatures(
    features,
    skyscrapersProblemFeatureAxes,
    skyscrapersProblemFeatureAxisDisplays,
  );
}

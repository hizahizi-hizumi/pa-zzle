import {
  formatProblemFeatures,
  type ProblemFeature,
  type ProblemFeatureAxisDisplay,
} from "@/components/problem-features";
import {
  type ShikakuProblemFeatureAxisId,
  type ShikakuProblemFeatures,
  shikakuProblemFeatureAxes,
} from "@/games/shikaku/problem/problem-pool";

export const shikakuProblemFeatureAxisDisplays = {
  "board-size": {
    label: "盤面",
    valueFormat: { kind: "square-board-size" },
  },
  "clue-count": {
    label: "四角の数",
    valueFormat: { kind: "count", unit: "個", rangeWidth: 2 },
  },
  "clue-kind-count": {
    label: "四角の大きさ",
    valueFormat: { kind: "count", unit: "種類" },
  },
} as const satisfies Record<
  ShikakuProblemFeatureAxisId,
  ProblemFeatureAxisDisplay
>;

export function formatShikakuProblemFeatures(
  features: ShikakuProblemFeatures,
): ProblemFeature[] {
  return formatProblemFeatures(
    features,
    shikakuProblemFeatureAxes,
    shikakuProblemFeatureAxisDisplays,
  );
}

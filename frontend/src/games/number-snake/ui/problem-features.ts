import {
  formatProblemFeatures,
  type ProblemFeature,
  type ProblemFeatureAxisDisplay,
} from "@/components/problem-features";
import type { NumberSnakeProblemFeatures } from "@/games/number-snake/problem/problem";
import {
  type NumberSnakeProblemFeatureAxisId,
  numberSnakeProblemFeatureAxes,
} from "@/games/number-snake/problem/problem-pool";

export const numberSnakeProblemFeatureAxisDisplays = {
  "board-size": {
    label: "盤面",
    valueFormat: { kind: "square-board-size" },
  },
  "given-count": {
    label: "初期数字",
    valueFormat: { kind: "count", unit: "個", rangeWidth: 2 },
  },
  "longest-hidden-run": {
    label: "いちばん長い抜け",
    valueFormat: { kind: "count", unit: "個", rangeWidth: 2 },
  },
} as const satisfies Record<
  NumberSnakeProblemFeatureAxisId,
  ProblemFeatureAxisDisplay
>;

export function formatNumberSnakeProblemFeatures(
  features: NumberSnakeProblemFeatures,
): ProblemFeature[] {
  return formatProblemFeatures(
    features,
    numberSnakeProblemFeatureAxes,
    numberSnakeProblemFeatureAxisDisplays,
  );
}

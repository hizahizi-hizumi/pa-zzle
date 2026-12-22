import {
  formatProblemFeatures,
  type ProblemFeature,
  type ProblemFeatureAxisDisplay,
} from "@/components/problem-features";
import {
  type LightUpProblemFeatureAxisId,
  type LightUpProblemFeatures,
  lightUpProblemFeatureAxes,
} from "@/games/light-up/problem/problem-pool";

export const lightUpProblemFeatureAxisDisplays = {
  "clue-count": {
    label: "数字",
    valueFormat: { kind: "count", unit: "個", rangeWidth: 3 },
  },
  "board-size": {
    label: "盤面",
    valueFormat: { kind: "square-board-size" },
  },
} as const satisfies Record<
  LightUpProblemFeatureAxisId,
  ProblemFeatureAxisDisplay
>;

export function formatLightUpProblemFeatures(
  features: LightUpProblemFeatures,
): ProblemFeature[] {
  return formatProblemFeatures(
    features,
    lightUpProblemFeatureAxes,
    lightUpProblemFeatureAxisDisplays,
  );
}

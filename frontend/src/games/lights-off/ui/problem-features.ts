import {
  formatProblemFeatures,
  type ProblemFeature,
  type ProblemFeatureAxisDisplay,
} from "@/components/problem-features";
import {
  type LightsOffProblemFeatureAxisId,
  type LightsOffProblemFeatures,
  lightsOffProblemFeatureAxes,
} from "@/games/lights-off/problem/problem-pool";

export const lightsOffProblemFeatureAxisDisplays = {
  "board-size": { label: "盤面", valueFormat: { kind: "square-board-size" } },
  "light-count": {
    label: "明かり",
    valueFormat: { kind: "count", unit: "個", rangeWidth: 3 },
  },
  "isolated-light-count": {
    label: "孤立した明かり",
    valueFormat: { kind: "count", unit: "個" },
  },
  "hole-count": { label: "穴", valueFormat: { kind: "count", unit: "マス" } },
} as const satisfies Record<
  LightsOffProblemFeatureAxisId,
  ProblemFeatureAxisDisplay
>;

export function formatLightsOffProblemFeatures(
  features: LightsOffProblemFeatures,
): ProblemFeature[] {
  return formatProblemFeatures(
    features,
    lightsOffProblemFeatureAxes.filter(
      ({ id }) => id !== "hole-count" || features.holeCount > 0,
    ),
    lightsOffProblemFeatureAxisDisplays,
  );
}

import {
  formatProblemFeatures,
  type ProblemFeature,
  type ProblemFeatureAxisDisplay,
} from "@/components/problem-features";
import {
  type MatchstickProblemFeatureAxisId,
  type MatchstickProblemFeatures,
  matchstickProblemFeatureAxes,
} from "@/games/matchstick/problem/problem-pool";

export const matchstickProblemFeatureAxisDisplays = {
  "subtraction-count": {
    label: "引き算",
    valueFormat: { kind: "count", unit: "か所" },
  },
  "repeated-digit-count": {
    label: "同じ数字",
    valueFormat: { kind: "count", unit: "個" },
  },
} as const satisfies Record<
  MatchstickProblemFeatureAxisId,
  ProblemFeatureAxisDisplay
>;

export function formatMatchstickProblemFeatures(
  features: MatchstickProblemFeatures,
): ProblemFeature[] {
  return formatProblemFeatures(
    features,
    matchstickProblemFeatureAxes,
    matchstickProblemFeatureAxisDisplays,
  );
}

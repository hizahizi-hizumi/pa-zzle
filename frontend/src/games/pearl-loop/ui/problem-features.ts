import {
  formatProblemFeatures,
  type ProblemFeature,
  type ProblemFeatureAxisDisplay,
} from "@/components/problem-features";
import {
  type PearlLoopProblemFeatureAxisId,
  type PearlLoopProblemFeatures,
  pearlLoopProblemFeatureAxes,
} from "@/games/pearl-loop/problem/problem-pool";

export const pearlLoopProblemFeatureAxisDisplays = {
  "board-size": {
    label: "盤面",
    valueFormat: { kind: "board-size" },
  },
  "black-pearl-count": {
    label: "黒い真珠",
    valueFormat: { kind: "count", unit: "個" },
  },
} as const satisfies Record<
  PearlLoopProblemFeatureAxisId,
  ProblemFeatureAxisDisplay
>;

export function formatPearlLoopProblemFeatures(
  features: PearlLoopProblemFeatures,
): ProblemFeature[] {
  return formatProblemFeatures(
    features,
    pearlLoopProblemFeatureAxes,
    pearlLoopProblemFeatureAxisDisplays,
  );
}

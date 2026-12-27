import {
  formatProblemFeatures,
  type ProblemFeature,
  type ProblemFeatureAxisDisplay,
} from "@/components/problem-features";
import {
  type LoopPuzzleProblemFeatureAxisId,
  type LoopPuzzleProblemFeatures,
  loopPuzzleProblemFeatureAxes,
} from "@/games/loop-puzzle/problem/problem-pool";

export const loopPuzzleProblemFeatureAxisDisplays = {
  "board-size": {
    label: "盤面",
    valueFormat: { kind: "board-size" },
  },
  "three-count": {
    label: "3 の数",
    valueFormat: { kind: "count", unit: "個", rangeWidth: 2 },
  },
} as const satisfies Record<
  LoopPuzzleProblemFeatureAxisId,
  ProblemFeatureAxisDisplay
>;

export function formatLoopPuzzleProblemFeatures(
  features: LoopPuzzleProblemFeatures,
): ProblemFeature[] {
  return formatProblemFeatures(
    features,
    loopPuzzleProblemFeatureAxes,
    loopPuzzleProblemFeatureAxisDisplays,
  );
}

import {
  formatProblemFeatures,
  type ProblemFeature,
  type ProblemFeatureAxisDisplay,
} from "@/components/problem-features";
import {
  type PipePuzzleProblemFeatureAxisId,
  type PipePuzzleProblemFeatures,
  pipePuzzleProblemFeatureAxes,
} from "@/games/pipe-puzzle/problem/problem-pool";

export const pipePuzzleProblemFeatureAxisDisplays = {
  "board-size": { label: "盤面", valueFormat: { kind: "board-size" } },
  "straight-count": {
    label: "まっすぐ",
    valueFormat: { kind: "count", unit: "本", rangeWidth: 3 },
  },
  "corner-end-count": {
    label: "四隅の行き止まり",
    valueFormat: { kind: "count", unit: "本" },
  },
} as const satisfies Record<
  PipePuzzleProblemFeatureAxisId,
  ProblemFeatureAxisDisplay
>;

export function formatPipePuzzleProblemFeatures(
  features: PipePuzzleProblemFeatures,
): ProblemFeature[] {
  return formatProblemFeatures(
    features,
    pipePuzzleProblemFeatureAxes,
    pipePuzzleProblemFeatureAxisDisplays,
  );
}

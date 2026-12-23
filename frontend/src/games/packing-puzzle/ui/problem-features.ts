import {
  formatProblemFeatures,
  type ProblemFeature,
  type ProblemFeatureAxisDisplay,
} from "@/components/problem-features";
import {
  type PackingPuzzleProblemFeatureAxisId,
  type PackingPuzzleProblemFeatures,
  packingPuzzleProblemFeatureAxes,
} from "@/games/packing-puzzle/problem/problem-pool";

export const packingPuzzleProblemFeatureAxisDisplays = {
  "frame-size": { label: "枠", valueFormat: { kind: "board-size" } },
  "longest-piece": {
    label: "最長のピース",
    valueFormat: { kind: "count", unit: "マス" },
  },
} as const satisfies Record<
  PackingPuzzleProblemFeatureAxisId,
  ProblemFeatureAxisDisplay
>;

export function formatPackingPuzzleProblemFeatures(
  features: PackingPuzzleProblemFeatures,
): ProblemFeature[] {
  return formatProblemFeatures(
    features,
    packingPuzzleProblemFeatureAxes,
    packingPuzzleProblemFeatureAxisDisplays,
  );
}

import {
  formatProblemFeatures,
  type ProblemFeature,
  type ProblemFeatureAxisDisplay,
} from "@/components/problem-features";
import {
  type FleetPuzzleProblemFeatureAxisId,
  type FleetPuzzleProblemFeatures,
  fleetPuzzleProblemFeatureAxes,
} from "@/games/fleet-puzzle/problem/problem-pool";

export const fleetPuzzleProblemFeatureAxisDisplays = {
  "board-size": {
    label: "盤面",
    valueFormat: { kind: "square-board-size" },
  },
} as const satisfies Record<
  FleetPuzzleProblemFeatureAxisId,
  ProblemFeatureAxisDisplay
>;

export function formatFleetPuzzleProblemFeatures(
  features: FleetPuzzleProblemFeatures,
): ProblemFeature[] {
  return formatProblemFeatures(
    features,
    fleetPuzzleProblemFeatureAxes,
    fleetPuzzleProblemFeatureAxisDisplays,
  );
}

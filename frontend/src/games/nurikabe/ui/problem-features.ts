import {
  formatProblemFeatures,
  type ProblemFeature,
  type ProblemFeatureAxisDisplay,
} from "@/components/problem-features";
import {
  type NurikabeProblemFeatureAxisId,
  type NurikabeProblemFeatures,
  nurikabeProblemFeatureAxes,
} from "@/games/nurikabe/problem/problem-pool";

export const nurikabeProblemFeatureAxisDisplays = {
  "board-size": { label: "盤面", valueFormat: { kind: "square-board-size" } },
} as const satisfies Record<
  NurikabeProblemFeatureAxisId,
  ProblemFeatureAxisDisplay
>;

export function formatNurikabeProblemFeatures(
  features: NurikabeProblemFeatures,
): ProblemFeature[] {
  return formatProblemFeatures(
    features,
    nurikabeProblemFeatureAxes,
    nurikabeProblemFeatureAxisDisplays,
  );
}

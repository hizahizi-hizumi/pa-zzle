import {
  formatProblemFeatures,
  type ProblemFeature,
  type ProblemFeatureAxisDisplay,
} from "@/components/problem-features";
import {
  type PegSolitaireProblemFeatureAxisId,
  type PegSolitaireProblemFeatures,
  pegSolitaireProblemFeatureAxes,
} from "@/games/peg-solitaire/problem/problem-pool";

export const pegSolitaireProblemFeatureAxisDisplays = {
  "peg-count": { label: "ペグ", valueFormat: { kind: "count", unit: "個" } },
  "cluster-count": {
    label: "ペグのかたまり",
    valueFormat: { kind: "count", unit: "か所" },
  },
} as const satisfies Record<
  PegSolitaireProblemFeatureAxisId,
  ProblemFeatureAxisDisplay
>;

export function formatPegSolitaireProblemFeatures(
  features: PegSolitaireProblemFeatures,
): ProblemFeature[] {
  return formatProblemFeatures(
    features,
    pegSolitaireProblemFeatureAxes,
    pegSolitaireProblemFeatureAxisDisplays,
  );
}

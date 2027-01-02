import {
  formatProblemFeatures,
  type ProblemFeature,
  type ProblemFeatureAxisDisplay,
} from "@/components/problem-features";
import {
  type TangramProblemFeatureAxisId,
  type TangramProblemFeatures,
  tangramProblemFeatureAxes,
} from "@/games/tangram/problem/problem-pool";

export const tangramProblemFeatureAxisDisplays = {
  "silhouette-corner": {
    label: "影の角",
    valueFormat: { kind: "count", unit: "か所" },
  },
  "sharp-corner": {
    label: "とがった角",
    valueFormat: { kind: "count", unit: "か所" },
  },
} as const satisfies Record<
  TangramProblemFeatureAxisId,
  ProblemFeatureAxisDisplay
>;

export function formatTangramProblemFeatures(
  features: TangramProblemFeatures,
): ProblemFeature[] {
  return formatProblemFeatures(
    features,
    tangramProblemFeatureAxes,
    tangramProblemFeatureAxisDisplays,
  );
}

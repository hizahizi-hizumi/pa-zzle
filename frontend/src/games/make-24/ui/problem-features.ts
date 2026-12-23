import {
  formatProblemFeatures,
  type ProblemFeature,
  type ProblemFeatureAxisDisplay,
} from "@/components/problem-features";
import {
  type Make24ProblemFeatureAxisId,
  type Make24ProblemFeatures,
  make24ProblemFeatureAxes,
} from "@/games/make-24/problem/problem-pool";

export const make24ProblemFeatureAxisDisplays = {
  "two-digit-number-count": {
    label: "2けたの数",
    valueFormat: { kind: "count", unit: "個" },
  },
  "odd-number-count": {
    label: "奇数",
    valueFormat: { kind: "count", unit: "個" },
  },
} as const satisfies Record<
  Make24ProblemFeatureAxisId,
  ProblemFeatureAxisDisplay
>;

export function formatMake24ProblemFeatures(
  features: Make24ProblemFeatures,
): ProblemFeature[] {
  return formatProblemFeatures(
    features,
    make24ProblemFeatureAxes,
    make24ProblemFeatureAxisDisplays,
  );
}

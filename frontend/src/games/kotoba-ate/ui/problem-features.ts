import {
  formatProblemFeatures,
  type ProblemFeature,
  type ProblemFeatureAxisDisplay,
} from "@/components/problem-features";
import {
  type KotobaAteProblemFeatureAxisId,
  type KotobaAteProblemFeatures,
  kotobaAteProblemFeatureAxes,
} from "@/games/kotoba-ate/problem/problem-pool";

export const kotobaAteProblemFeatureAxisDisplays = {
  "included-kana-count": {
    label: "入っている文字",
    valueFormat: { kind: "count", unit: "個" },
  },
  "exact-kana-count": {
    label: "うち場所も合う文字",
    valueFormat: { kind: "count", unit: "個" },
  },
} as const satisfies Record<
  KotobaAteProblemFeatureAxisId,
  ProblemFeatureAxisDisplay
>;

export function formatKotobaAteProblemFeatures(
  features: KotobaAteProblemFeatures,
): ProblemFeature[] {
  return [
    { label: "最初の言葉", value: features.opener },
    ...formatProblemFeatures(
      features,
      kotobaAteProblemFeatureAxes,
      kotobaAteProblemFeatureAxisDisplays,
    ),
  ];
}

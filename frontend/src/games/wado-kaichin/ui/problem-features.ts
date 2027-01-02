import {
  formatProblemFeatures,
  type ProblemFeature,
  type ProblemFeatureAxisDisplay,
} from "@/components/problem-features";
import {
  type WadoKaichinProblemFeatureAxisId,
  type WadoKaichinProblemFeatures,
  wadoKaichinProblemFeatureAxes,
} from "@/games/wado-kaichin/problem/problem-pool";

export const wadoKaichinProblemFeatureAxisDisplays = {
  "many-stroke-kanji-count": {
    label: "10画以上の漢字",
    valueFormat: { kind: "count", unit: "個" },
  },
} as const satisfies Record<
  WadoKaichinProblemFeatureAxisId,
  ProblemFeatureAxisDisplay
>;

export function formatWadoKaichinProblemFeatures(
  features: WadoKaichinProblemFeatures,
): ProblemFeature[] {
  return formatProblemFeatures(
    features,
    wadoKaichinProblemFeatureAxes,
    wadoKaichinProblemFeatureAxisDisplays,
  );
}

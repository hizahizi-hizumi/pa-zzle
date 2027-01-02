import {
  formatProblemFeatures,
  type ProblemFeature,
  type ProblemFeatureAxisDisplay,
} from "@/components/problem-features";
import {
  type TsumeReversiProblemFeatureAxisId,
  type TsumeReversiProblemFeatures,
  tsumeReversiProblemFeatureAxes,
} from "@/games/tsume-reversi/problem/problem-pool";

export const tsumeReversiProblemFeatureAxisDisplays = {
  "empty-corner-count": {
    label: "空いている角",
    valueFormat: { kind: "count", unit: "か所" },
  },
  "white-stone-count": {
    label: "白い石",
    valueFormat: { kind: "count", unit: "個", rangeWidth: 3 },
  },
} as const satisfies Record<
  TsumeReversiProblemFeatureAxisId,
  ProblemFeatureAxisDisplay
>;

export function formatTsumeReversiProblemFeatures(
  features: TsumeReversiProblemFeatures,
): ProblemFeature[] {
  return formatProblemFeatures(
    features,
    tsumeReversiProblemFeatureAxes,
    tsumeReversiProblemFeatureAxisDisplays,
  );
}

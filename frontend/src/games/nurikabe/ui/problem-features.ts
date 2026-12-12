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

/** 盤面は正方形だけなので「10×10」と示す。最大の島は1レベルの中で値の種類が少ないので、範囲にまとめない。 */
export const nurikabeProblemFeatureAxisDisplays = {
  "board-size": { label: "盤面", valueFormat: { kind: "square-board-size" } },
  "largest-island": {
    label: "最大の島",
    valueFormat: { kind: "count", unit: "マス" },
  },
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

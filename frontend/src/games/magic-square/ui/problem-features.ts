import {
  formatProblemFeatures,
  type ProblemFeature,
  type ProblemFeatureAxisDisplay,
} from "@/components/problem-features";
import {
  type MagicSquareProblemFeatureAxisId,
  type MagicSquareProblemFeatures,
  magicSquareProblemFeatureAxes,
} from "@/games/magic-square/problem/problem-pool";

/** 空きだけの列は 0〜3本と値の種類が少ないので、範囲にまとめない。 */
export const magicSquareProblemFeatureAxisDisplays = {
  "board-size": {
    label: "盤面",
    valueFormat: { kind: "square-board-size" },
  },
  "given-count": {
    label: "最初の数",
    valueFormat: { kind: "count", unit: "個", rangeWidth: 2 },
  },
  "empty-line-count": {
    label: "空きだけの列",
    valueFormat: { kind: "count", unit: "本" },
  },
} as const satisfies Record<
  MagicSquareProblemFeatureAxisId,
  ProblemFeatureAxisDisplay
>;

export function formatMagicSquareProblemFeatures(
  features: MagicSquareProblemFeatures,
): ProblemFeature[] {
  const shownAxes = magicSquareProblemFeatureAxes.filter(
    ({ id }) => id !== "empty-line-count" || features.emptyLineCount > 0,
  );
  return formatProblemFeatures(
    features,
    shownAxes,
    magicSquareProblemFeatureAxisDisplays,
  );
}

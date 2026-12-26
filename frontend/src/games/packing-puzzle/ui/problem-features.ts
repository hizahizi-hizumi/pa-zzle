import {
  formatProblemFeatureCount,
  formatProblemFeatures,
  type ProblemFeature,
  type ProblemFeatureAxisDisplay,
} from "@/components/problem-features";
import {
  type PackingPuzzleProblemFeatureAxisId,
  type PackingPuzzleProblemFeatures,
  packingPuzzleProblemFeatureAxes,
} from "@/games/packing-puzzle/problem/problem-pool";

export const packingPuzzleProblemFeatureAxisDisplays = {
  "frame-size": { label: "枠", valueFormat: { kind: "board-size" } },
  "inner-closed-group": {
    label: "内側のマスの無い所",
    valueFormat: { kind: "count", unit: "か所" },
  },
  "longest-piece": {
    label: "最長のピース",
    valueFormat: { kind: "count", unit: "マス" },
  },
} as const satisfies Record<
  PackingPuzzleProblemFeatureAxisId,
  ProblemFeatureAxisDisplay
>;

/** 図鑑の詳しい表示に出す特徴。絞り込みの軸に、枠の大きさとほぼ同じ分かれ方をするので軸にしないピースの数を添える。 */
export function formatPackingPuzzleProblemFeatures(
  features: PackingPuzzleProblemFeatures,
): ProblemFeature[] {
  return [
    ...formatProblemFeatures(
      features,
      packingPuzzleProblemFeatureAxes,
      packingPuzzleProblemFeatureAxisDisplays,
    ),
    {
      label: "ピース",
      value: formatProblemFeatureCount(features.pieceCount, "個"),
    },
  ];
}

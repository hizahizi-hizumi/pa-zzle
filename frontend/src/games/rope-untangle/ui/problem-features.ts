import {
  formatProblemFeatures,
  type ProblemFeature,
  type ProblemFeatureAxisDisplay,
} from "@/components/problem-features";
import {
  type RopeUntangleProblemFeatureAxisId,
  type RopeUntangleProblemFeatures,
  ropeUntangleProblemFeatureAxes,
} from "@/games/rope-untangle/problem/problem-pool";

export const ropeUntangleProblemFeatureAxisDisplays = {
  "rope-count": {
    label: "ロープ",
    valueFormat: { kind: "count", unit: "本" },
  },
  "crossing-count": {
    label: "重なり",
    valueFormat: { kind: "count", unit: "か所", rangeWidth: 2 },
  },
  "pinned-end-count": {
    label: "動かせない端",
    valueFormat: { kind: "count", unit: "個" },
  },
} as const satisfies Record<
  RopeUntangleProblemFeatureAxisId,
  ProblemFeatureAxisDisplay
>;

export function formatRopeUntangleProblemFeatures(
  features: RopeUntangleProblemFeatures,
): ProblemFeature[] {
  return formatProblemFeatures(
    features,
    // 動かせない端の無い問題では、そのことを特徴として出さない。
    ropeUntangleProblemFeatureAxes.filter(
      ({ id }) => id !== "pinned-end-count" || features.pinnedEndCount > 0,
    ),
    ropeUntangleProblemFeatureAxisDisplays,
  );
}

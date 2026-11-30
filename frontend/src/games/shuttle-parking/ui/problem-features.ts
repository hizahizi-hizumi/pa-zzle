import {
  formatProblemFeatures,
  type ProblemFeature,
  type ProblemFeatureAxisDisplay,
} from "@/components/problem-features";
import {
  type ShuttleParkingProblemFeatureAxisId,
  type ShuttleParkingProblemFeatures,
  shuttleParkingProblemFeatureAxes,
} from "@/games/shuttle-parking/problem/problem-pool";

export const shuttleParkingProblemFeatureAxisDisplays = {
  "exit-sides": {
    label: "出口",
    valueFormat: { kind: "count", unit: "辺" },
  },
  "bay-count": {
    label: "待機枠",
    valueFormat: { kind: "count", unit: "か所" },
  },
  // 列の人数は車12台の定員の合計で24〜36人になり、1人ごとでは選択肢が多いので、2人ごとにまとめる。
  "passenger-count": {
    label: "乗客",
    valueFormat: { kind: "count", unit: "人", rangeWidth: 2 },
  },
} as const satisfies Record<
  ShuttleParkingProblemFeatureAxisId,
  ProblemFeatureAxisDisplay
>;

export function formatShuttleParkingProblemFeatures(
  features: ShuttleParkingProblemFeatures,
): ProblemFeature[] {
  return formatProblemFeatures(
    features,
    shuttleParkingProblemFeatureAxes,
    shuttleParkingProblemFeatureAxisDisplays,
  );
}

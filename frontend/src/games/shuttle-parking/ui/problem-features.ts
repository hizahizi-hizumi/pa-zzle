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
  "passenger-count": {
    label: "乗客",
    valueFormat: { kind: "count", unit: "人", rangeWidth: 3 },
  },
  "color-run-count": {
    label: "列の色のまとまり",
    valueFormat: { kind: "count", unit: "個", rangeWidth: 3 },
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

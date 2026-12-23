import {
  formatProblemFeatures,
  type ProblemFeature,
  type ProblemFeatureAxisDisplay,
} from "@/components/problem-features";
import {
  type LineConnectProblemFeatureAxisId,
  type LineConnectProblemFeatures,
  lineConnectProblemFeatureAxes,
} from "@/games/line-connect/problem/problem-pool";

export const lineConnectProblemFeatureAxisDisplays = {
  "board-size": { label: "盤面", valueFormat: { kind: "board-size" } },
  "line-count": { label: "線", valueFormat: { kind: "count", unit: "本" } },
  "corner-terminal-count": {
    label: "四隅の丸",
    valueFormat: { kind: "count", unit: "個" },
  },
} as const satisfies Record<
  LineConnectProblemFeatureAxisId,
  ProblemFeatureAxisDisplay
>;

export function formatLineConnectProblemFeatures(
  features: LineConnectProblemFeatures,
): ProblemFeature[] {
  return formatProblemFeatures(
    features,
    lineConnectProblemFeatureAxes,
    lineConnectProblemFeatureAxisDisplays,
  );
}

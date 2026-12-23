import { HowToPlayCaptionLayers } from "@/components/HowToPlayCaptionLayers";
import { HowToPlayMarkLegend } from "@/components/HowToPlayMarkLegend";
import {
  HowToPlayVerdict,
  type HowToPlayVerdictLabels,
} from "@/components/HowToPlayVerdict";
import {
  type LineConnectExampleBoard,
  type LineConnectExampleCandidate,
  listLineConnectExampleConnectedLines,
} from "@/games/line-connect/ui/LineConnectHowToPlayDialog/example-board";

type ConnectCaptionProps = {
  example: LineConnectExampleBoard;
  candidates: readonly LineConnectExampleCandidate[];
};

const candidateLabels: HowToPlayVerdictLabels = {
  allowed: "つなげる",
  disallowed: "通れない",
};

const resultLabels: HowToPlayVerdictLabels = {
  allowed: "つながった",
  disallowed: "通れない",
};

export function ConnectCaption({ example, candidates }: ConnectCaptionProps) {
  const connected = listLineConnectExampleConnectedLines(example).length > 0;
  const blocked =
    example.lastNotice?.change === "blocked" &&
    example.lastNotice.reason === "other-terminal";
  const settled = connected || blocked;
  return (
    <HowToPlayCaptionLayers
      layers={[
        {
          id: "candidates",
          shown: !settled,
          content: (
            <HowToPlayMarkLegend
              labels={candidateLabels}
              shownMarks={{
                allowed: candidates.some(
                  ({ verdict }) => verdict === "allowed",
                ),
                disallowed: candidates.some(
                  ({ verdict }) => verdict === "disallowed",
                ),
              }}
            />
          ),
        },
        {
          id: "result",
          shown: settled,
          content: (
            <HowToPlayVerdict
              verdict={connected ? "allowed" : "disallowed"}
              labels={resultLabels}
              ruleReason={connected || !blocked ? undefined : "違う数字の丸"}
            />
          ),
        },
      ]}
    />
  );
}

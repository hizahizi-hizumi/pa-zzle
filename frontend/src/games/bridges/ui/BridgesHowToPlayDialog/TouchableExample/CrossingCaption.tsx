import { HowToPlayCaptionLayers } from "@/components/HowToPlayCaptionLayers";
import { HowToPlayMarkLegend } from "@/components/HowToPlayMarkLegend";
import {
  HowToPlayVerdict,
  type HowToPlayVerdictLabels,
} from "@/components/HowToPlayVerdict";
import { HowToPlayVerdictLine } from "@/components/HowToPlayVerdictLine";
import {
  type BridgesExampleBoard,
  type BridgesExampleCandidate,
  judgeBridgesExampleCrossing,
} from "@/games/bridges/ui/BridgesHowToPlayDialog/example-board";
import {
  crossingWords,
  overIslandsReason,
} from "@/games/bridges/ui/BridgesHowToPlayDialog/TouchableExample/caption-words";

type CrossingCaptionProps = {
  example: BridgesExampleBoard;
  candidates: readonly BridgesExampleCandidate[];
};

const markLabels: HowToPlayVerdictLabels = {
  allowed: crossingWords.allowed,
  disallowed: crossingWords.disallowed,
};

const resultLabels: HowToPlayVerdictLabels = {
  allowed: crossingWords.placed,
  disallowed: crossingWords.disallowed,
};

export function CrossingCaption({ example, candidates }: CrossingCaptionProps) {
  const { kind, overIslands } = judgeBridgesExampleCrossing(example);
  const reason = overIslands ? overIslandsReason : undefined;
  return (
    <HowToPlayCaptionLayers
      layers={[
        {
          id: "legend",
          shown: kind === "legend",
          content: (
            <HowToPlayMarkLegend
              labels={markLabels}
              shownMarks={{
                allowed: candidates.some(({ allowed }) => allowed),
                disallowed: candidates.some(({ allowed }) => !allowed),
              }}
            />
          ),
        },
        {
          id: "result",
          shown: kind === "blocked" || kind === "placed",
          content: (
            <HowToPlayVerdict
              verdict={kind === "placed" ? "allowed" : "disallowed"}
              labels={resultLabels}
              reason={reason}
            />
          ),
        },
        {
          id: "ambiguous",
          shown: kind === "ambiguous",
          content: (
            <HowToPlayVerdictLine>
              {crossingWords.ambiguous}
            </HowToPlayVerdictLine>
          ),
        },
        {
          id: "removed",
          shown: kind === "removed",
          content: (
            <HowToPlayVerdictLine>{crossingWords.removed}</HowToPlayVerdictLine>
          ),
        },
      ]}
    />
  );
}

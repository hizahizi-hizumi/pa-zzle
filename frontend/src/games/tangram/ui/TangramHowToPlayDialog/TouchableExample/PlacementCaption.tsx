import { HowToPlayCaptionLayers } from "@/components/HowToPlayCaptionLayers";
import { HowToPlayVerdict } from "@/components/HowToPlayVerdict";
import type { TangramExampleAnswer } from "@/games/tangram/ui/TangramHowToPlayDialog/example-board";

type PlacementCaptionProps = {
  answer: TangramExampleAnswer;
  /** 置けないわけ。 */
  ruleReason: string;
};

const triedLabels = { allowed: "置けた", disallowed: "置けない" };
const untriedLabels = { allowed: "置ける", disallowed: "置けない" };

/** 言葉を入れ替えても周りが動かないよう、出しうる言葉を重ねて置く。 */
export function PlacementCaption({
  answer,
  ruleReason,
}: PlacementCaptionProps) {
  return (
    <HowToPlayCaptionLayers
      layers={[
        {
          id: "untried",
          shown: answer !== "done",
          content: (
            <HowToPlayVerdict
              verdict={answer === "disallowed" ? "disallowed" : "allowed"}
              labels={untriedLabels}
              ruleReason={answer === "disallowed" ? ruleReason : undefined}
            />
          ),
        },
        {
          id: "done",
          shown: answer === "done",
          content: <HowToPlayVerdict verdict="allowed" labels={triedLabels} />,
        },
      ]}
    />
  );
}

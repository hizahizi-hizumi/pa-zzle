import { HowToPlayCaptionLayers } from "@/components/HowToPlayCaptionLayers";
import { HowToPlayVerdict } from "@/components/HowToPlayVerdict";
import type { TangramExampleAnswer } from "@/games/tangram/ui/TangramHowToPlayDialog/example-board";

type PlacementCaptionProps = {
  answer: TangramExampleAnswer;
  /** 試す前に添える、置けないわけ。 */
  blockedReason?: string;
  /** 離した所で置けなかったわけ。弾かれた直後だけ渡す。 */
  rejection: string | undefined;
};

const untriedLabels = { allowed: "置ける", disallowed: "置けない" };
/** ほかに入る所や向きがあっても食い違わないよう、試した手の結果だけを言う。 */
const triedLabels = { allowed: "置けた", disallowed: "置けなかった" };

/** 言葉を入れ替えても周りが動かないよう、出しうる言葉を重ねて置く。 */
export function PlacementCaption({
  answer,
  blockedReason,
  rejection,
}: PlacementCaptionProps) {
  const tried = answer === "done" || rejection !== undefined;
  return (
    <HowToPlayCaptionLayers
      layers={[
        {
          id: "untried",
          shown: !tried,
          content: (
            <HowToPlayVerdict
              verdict={answer === "disallowed" ? "disallowed" : "allowed"}
              labels={untriedLabels}
              ruleReason={answer === "disallowed" ? blockedReason : undefined}
            />
          ),
        },
        {
          id: "tried",
          shown: tried,
          content: (
            <HowToPlayVerdict
              verdict={rejection === undefined ? "allowed" : "disallowed"}
              labels={triedLabels}
              ruleReason={rejection}
            />
          ),
        },
      ]}
    />
  );
}

import { HowToPlayCaptionLayers } from "@/components/HowToPlayCaptionLayers";
import { HowToPlayVerdict } from "@/components/HowToPlayVerdict";
import type { PackingPuzzleExampleAnswer } from "@/games/packing-puzzle/ui/PackingPuzzleHowToPlayDialog/example-board";

type ExampleCaptionProps = {
  answer: PackingPuzzleExampleAnswer;
  labels: Record<PackingPuzzleExampleAnswer, string>;
  /** 入らないわけ。 */
  ruleReason?: string;
  /** 置けない所で離した直後のわけ。 */
  rejection?: string;
};

/** 言葉を入れ替えても周りが動かないよう、出しうる言葉を重ねて置く。 */
export function ExampleCaption({
  answer,
  labels: { allowed, done, disallowed },
  ruleReason,
  rejection,
}: ExampleCaptionProps) {
  return (
    <HowToPlayCaptionLayers
      layers={[
        {
          id: "untried",
          shown: answer !== "done",
          content: (
            <HowToPlayVerdict
              verdict={answer === "disallowed" ? "disallowed" : "allowed"}
              labels={{ allowed, disallowed }}
              ruleReason={answer === "disallowed" ? ruleReason : undefined}
              reason={rejection}
            />
          ),
        },
        {
          id: "done",
          shown: answer === "done",
          content: (
            <HowToPlayVerdict
              verdict="allowed"
              labels={{ allowed: done, disallowed }}
              reason={rejection}
            />
          ),
        },
      ]}
    />
  );
}

import { HowToPlayCaptionLayers } from "@/components/HowToPlayCaptionLayers";
import { HowToPlayVerdict } from "@/components/HowToPlayVerdict";
import type { PackingPuzzleExampleAnswer } from "@/games/packing-puzzle/ui/PackingPuzzleHowToPlayDialog/example-board";

type ExampleCaptionProps = {
  answer: PackingPuzzleExampleAnswer;
  labels: Record<PackingPuzzleExampleAnswer["verdict"], string>;
};

/** 言葉を入れ替えても周りが動かないよう、出しうる言葉を重ねて置く。 */
export function ExampleCaption({
  answer: { verdict, reason },
  labels: { allowed, done, disallowed },
}: ExampleCaptionProps) {
  return (
    <HowToPlayCaptionLayers
      layers={[
        {
          id: "untried",
          shown: verdict !== "done",
          content: (
            <HowToPlayVerdict
              verdict={verdict === "disallowed" ? "disallowed" : "allowed"}
              labels={{ allowed, disallowed }}
              ruleReason={reason}
            />
          ),
        },
        {
          id: "done",
          shown: verdict === "done",
          content: (
            <HowToPlayVerdict
              verdict="allowed"
              labels={{ allowed: done, disallowed }}
            />
          ),
        },
      ]}
    />
  );
}

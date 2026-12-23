import { HowToPlayCaptionLayers } from "@/components/HowToPlayCaptionLayers";
import { HowToPlayVerdict } from "@/components/HowToPlayVerdict";
import type { NumberSnakeExampleCaption } from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog/example-caption";

type ExampleCaptionProps = {
  caption: NumberSnakeExampleCaption;
};

export function ExampleCaption({ caption }: ExampleCaptionProps) {
  if (caption.type === "verdict") {
    const { verdict, labels, ruleReason } = caption;
    return (
      <HowToPlayVerdict
        verdict={verdict}
        labels={labels}
        ruleReason={ruleReason}
      />
    );
  }
  return (
    <HowToPlayCaptionLayers
      layers={caption.words.map((word) => ({
        id: word,
        shown: word === caption.shown,
        content: word,
      }))}
    />
  );
}

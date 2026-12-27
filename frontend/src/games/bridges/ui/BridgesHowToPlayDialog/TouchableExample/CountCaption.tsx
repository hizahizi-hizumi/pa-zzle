import {
  HowToPlayVerdict,
  type HowToPlayVerdictLabels,
} from "@/components/HowToPlayVerdict";
import {
  type BridgesExampleBoard,
  judgeBridgesExampleCount,
} from "@/games/bridges/ui/BridgesHowToPlayDialog/example-board";

type CountCaptionProps = {
  example: BridgesExampleBoard;
};

const countLabels: HowToPlayVerdictLabels = {
  allowed: "ちょうど",
  disallowed: "多すぎ",
};

export function CountCaption({ example }: CountCaptionProps) {
  return (
    <HowToPlayVerdict
      verdict={judgeBridgesExampleCount(example)}
      labels={countLabels}
    />
  );
}

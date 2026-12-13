import { HowToPlayVerdict } from "@/components/HowToPlayVerdict";
import {
  type HitofudePuzzleExampleBoard,
  judgeHitofudePuzzleExampleShape,
  listHitofudePuzzleExampleRemainingCells,
} from "@/games/hitofude-puzzle/ui/HitofudePuzzleHowToPlayDialog/example-board";
import {
  describeRemainingCells,
  shapeLabels,
} from "@/games/hitofude-puzzle/ui/HitofudePuzzleHowToPlayDialog/TouchableExample/caption-words";

type ShapeCaptionProps = {
  example: HitofudePuzzleExampleBoard;
};

export function ShapeCaption({ example }: ShapeCaptionProps) {
  const verdict = judgeHitofudePuzzleExampleShape(example);
  return (
    <HowToPlayVerdict
      verdict={verdict}
      labels={shapeLabels}
      ruleReason={
        verdict === "allowed"
          ? undefined
          : describeRemainingCells(
              listHitofudePuzzleExampleRemainingCells(example).length,
            )
      }
    />
  );
}

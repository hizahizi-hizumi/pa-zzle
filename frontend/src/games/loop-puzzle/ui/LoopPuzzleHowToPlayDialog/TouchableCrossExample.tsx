import { HowToPlayExample } from "@/components/HowToPlayExample";
import { findLoopPuzzleExampleHintEdge } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/example-board";
import { crossExample } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/figure-boards";
import { HowToPlayBoard } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/HowToPlayFigure";
import { useTouchableExample } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/use-touchable-example";

export function TouchableCrossExample() {
  const touchable = useTouchableExample(crossExample);
  return (
    <HowToPlayExample
      figure={
        <HowToPlayBoard
          touchable={touchable}
          hintEdge={findLoopPuzzleExampleHintEdge(
            crossExample,
            touchable.session.puzzleState,
          )}
        />
      }
    />
  );
}

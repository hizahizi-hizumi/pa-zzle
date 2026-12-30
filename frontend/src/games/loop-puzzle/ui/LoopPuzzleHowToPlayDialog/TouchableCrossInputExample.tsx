import { HowToPlayInputToggleExample } from "@/components/HowToPlayInputToggleExample";
import { countLoopPuzzleDots } from "@/games/loop-puzzle/puzzle/grid";
import { LoopPuzzleCrossInputToggle } from "@/games/loop-puzzle/ui/LoopPuzzleCrossInputToggle";
import { crossExample } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/figure-boards";
import { HowToPlayBoard } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/HowToPlayBoard";
import { useTouchableExample } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/use-touchable-example";
import { loopPuzzleGroundDesign } from "@/games/loop-puzzle/ui/loop-puzzle-ground-design";

const [hintEdge = null] = crossExample.hintEdges;

const everyDot = Array.from(
  { length: countLoopPuzzleDots(crossExample.board) },
  (_, dot) => dot,
);

export function TouchableCrossInputExample() {
  const touchable = useTouchableExample(crossExample);
  const { inputMode, changed, toggleCrossInput } = touchable;
  const crossing = inputMode === "cross";

  return (
    <HowToPlayInputToggleExample
      groundDesign={loopPuzzleGroundDesign}
      board={
        <HowToPlayBoard
          touchable={touchable}
          hintEdge={crossing && !changed ? hintEdge : null}
          touchLockDots={crossing ? everyDot : undefined}
        />
      }
      togglePressHintShown={!crossing && !changed}
      renderToggle={(overlay) => (
        <LoopPuzzleCrossInputToggle
          inputMode={inputMode}
          overlay={overlay}
          onToggle={toggleCrossInput}
        />
      )}
    />
  );
}

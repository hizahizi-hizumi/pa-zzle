import { HowToPlayExample } from "@/components/HowToPlayExample";
import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import { getPlaySceneAttributes } from "@/components/play-scene";
import { countLoopPuzzleDots } from "@/games/loop-puzzle/puzzle/grid";
import { LoopPuzzleCrossInputToggle } from "@/games/loop-puzzle/ui/LoopPuzzleCrossInputToggle";
import { cycleExample } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/figure-boards";
import { HowToPlayBoard } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/HowToPlayBoard";
import { useTouchableExample } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/use-touchable-example";
import { loopPuzzleGroundDesign } from "@/games/loop-puzzle/ui/loop-puzzle-ground-design";

const [hintEdge = null] = cycleExample.hintEdges;

const everyDot = Array.from(
  { length: countLoopPuzzleDots(cycleExample.board) },
  (_, dot) => dot,
);

export function TouchableCrossInputExample() {
  const touchable = useTouchableExample(cycleExample);
  const { inputMode, changed, toggleCrossInput } = touchable;
  const crossing = inputMode === "cross";

  return (
    <HowToPlayExample
      figure={
        <div
          {...getPlaySceneAttributes(loopPuzzleGroundDesign)}
          className="flex flex-col items-center gap-6"
        >
          <HowToPlayBoard
            touchable={touchable}
            hintEdge={crossing && !changed ? hintEdge : null}
            touchLockDots={crossing ? everyDot : undefined}
          />
          <div className="w-32">
            <LoopPuzzleCrossInputToggle
              inputMode={inputMode}
              overlay={
                !crossing && !changed ? (
                  <HowToPlayPressHint
                    frame="edge"
                    outline="square"
                    pointer="outside-corner"
                  />
                ) : null
              }
              onToggle={toggleCrossInput}
            />
          </div>
        </div>
      }
    />
  );
}

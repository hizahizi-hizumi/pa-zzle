import { useState } from "react";

import { HowToPlayExample } from "@/components/HowToPlayExample";
import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import {
  type FleetPuzzlePlacedMark,
  INITIAL_FLEET_PUZZLE_SELECTED_MARK,
} from "@/games/fleet-puzzle/puzzle/board";
import { createFleetPuzzleBoardView } from "@/games/fleet-puzzle/puzzle/board-view";
import { findFleetPuzzleSelectMarkHint } from "@/games/fleet-puzzle/ui/FleetPuzzleHowToPlayDialog/example-board";
import { blankBoard } from "@/games/fleet-puzzle/ui/FleetPuzzleHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/fleet-puzzle/ui/FleetPuzzleHowToPlayDialog/HowToPlayFigure";
import { useTouchableExample } from "@/games/fleet-puzzle/ui/FleetPuzzleHowToPlayDialog/use-touchable-example";
import { FleetPuzzleMarkToggle } from "@/games/fleet-puzzle/ui/FleetPuzzleMarkToggle";

/** 本番と同じ切り替えで、置く物を選んでからマスを押す例。 */
export function TouchableSelectMarkExample() {
  const touchable = useTouchableExample(blankBoard);
  const [selectedMark, setSelectedMark] = useState<FleetPuzzlePlacedMark>(
    INITIAL_FLEET_PUZZLE_SELECTED_MARK,
  );
  const { board, marks, shownMarks } = touchable;
  const hint = findFleetPuzzleSelectMarkHint(shownMarks, selectedMark);

  return (
    <HowToPlayExample
      figure={
        <div className="flex flex-col items-center gap-6">
          <HowToPlayFigure
            view={createFleetPuzzleBoardView(board, shownMarks, marks)}
            size="example"
            clueBandShown={false}
            operation={touchable.operation}
            shipDecision={touchable.shipDecision}
            selectedMark={selectedMark}
            cellOverlays={
              hint?.type === "press"
                ? new Map([
                    [
                      hint.cellIndex,
                      <HowToPlayPressHint
                        key="hint"
                        ground={
                          (shownMarks[hint.cellIndex] ?? null) === null
                            ? "light"
                            : "dark"
                        }
                        outline="square"
                        pointer="center"
                      />,
                    ],
                  ])
                : undefined
            }
            input={{
              onTraceStroke: touchable.traceStroke,
              onEndStroke: touchable.endStroke,
              onCancelStroke: touchable.cancelStroke,
              onPressClue: touchable.pressLine,
            }}
          />
          <FleetPuzzleMarkToggle
            selectedMark={selectedMark}
            disabled={false}
            onSelect={setSelectedMark}
            cue={
              hint?.type === "select"
                ? {
                    mark: hint.mark,
                    overlay: (
                      <HowToPlayPressHint
                        ground="light"
                        frame="edge"
                        outline="slightly-rounded"
                        pointer="outside-corner"
                      />
                    ),
                  }
                : null
            }
          />
        </div>
      }
    />
  );
}

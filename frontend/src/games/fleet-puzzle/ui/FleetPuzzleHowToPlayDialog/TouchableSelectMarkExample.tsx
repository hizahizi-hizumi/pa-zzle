import { useState } from "react";

import { HowToPlayExample } from "@/components/HowToPlayExample";
import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import type { FleetPuzzlePlacedMark } from "@/games/fleet-puzzle/puzzle/board";
import { createFleetPuzzleBoardView } from "@/games/fleet-puzzle/puzzle/board-view";
import {
  blankBoard,
  selectMarkPlacements,
} from "@/games/fleet-puzzle/ui/FleetPuzzleHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/fleet-puzzle/ui/FleetPuzzleHowToPlayDialog/HowToPlayFigure";
import { useTouchableExample } from "@/games/fleet-puzzle/ui/FleetPuzzleHowToPlayDialog/use-touchable-example";
import { FleetPuzzleMarkToggle } from "@/games/fleet-puzzle/ui/FleetPuzzleMarkToggle";

/** 本番と同じ切り替えで、置く物を選んでからマスを押す例。 */
export function TouchableSelectMarkExample() {
  const touchable = useTouchableExample(blankBoard);
  const [selectedMark, setSelectedMark] =
    useState<FleetPuzzlePlacedMark>("ship");
  const { board, marks, shownMarks } = touchable;
  const next = selectMarkPlacements.find(
    ({ cellIndex, mark }) => shownMarks[cellIndex] !== mark,
  );
  const nextSelected = next?.mark === selectedMark;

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
              next !== undefined && nextSelected
                ? new Map([
                    [
                      next.cellIndex,
                      <HowToPlayPressHint
                        key="hint"
                        ground={
                          (shownMarks[next.cellIndex] ?? null) === null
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
              next === undefined || nextSelected
                ? null
                : {
                    mark: next.mark,
                    overlay: (
                      <HowToPlayPressHint
                        ground="light"
                        frame="edge"
                        outline="slightly-rounded"
                        pointer="outside-corner"
                      />
                    ),
                  }
            }
          />
        </div>
      }
    />
  );
}

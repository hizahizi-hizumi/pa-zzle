import { useCallback, useEffect, useMemo, useState } from "react";

import { HowToPlayGoalFrame } from "@/components/HowToPlayGoalFrame";
import type { FleetPuzzleOperation } from "@/games/fleet-puzzle/play/operation";
import { useShipDecision } from "@/games/fleet-puzzle/play/use-ship-decision";
import { fillFleetPuzzleBlanks } from "@/games/fleet-puzzle/puzzle/board";
import { createFleetPuzzleBoardView } from "@/games/fleet-puzzle/puzzle/board-view";
import { getClearStepCount } from "@/games/fleet-puzzle/ui/board/clear/clear-steps";
import { FleetPuzzleClearAnimation } from "@/games/fleet-puzzle/ui/board/clear/FleetPuzzleClearAnimation";
import type { FleetPuzzleCompletion } from "@/games/fleet-puzzle/ui/board/fleet-puzzle-completion";
import {
  createGoalMarks,
  goalFigure,
  goalShipCells,
} from "@/games/fleet-puzzle/ui/FleetPuzzleHowToPlayDialog/goal-playback";
import { HowToPlayFigure } from "@/games/fleet-puzzle/ui/FleetPuzzleHowToPlayDialog/HowToPlayFigure";
import { seaColorStyle } from "@/games/fleet-puzzle/ui/sea-colors";
import { prefersReducedMotion } from "@/lib/motion";

const GOAL_START_HOLD_MS = 800;
const GOAL_PLACE_INTERVAL_MS = 450;

const goalCellCount = goalShipCells.length;
const goalClearStepCount = getClearStepCount(goalFigure.board.fleet.length);

const completion: FleetPuzzleCompletion = {
  mistCellIndices: createGoalMarks(goalCellCount).flatMap((mark, cellIndex) =>
    mark === null ? [cellIndex] : [],
  ),
  originCellIndex: goalShipCells.at(-1) ?? 0,
};

function createPlacedOperation(count: number): FleetPuzzleOperation | null {
  const cellIndex = goalShipCells[count - 1];
  return cellIndex === undefined
    ? null
    : { id: count, type: "ship-placed", cellIndices: [cellIndex] };
}

export function GoalPlayback() {
  const [settled, setSettled] = useState(false);
  const [placedCount, setPlacedCount] = useState(0);
  const [celebrating, setCelebrating] = useState(false);
  const [replayCount, setReplayCount] = useState(0);

  useEffect(() => {
    if (settled) {
      return;
    }
    const timers = prefersReducedMotion()
      ? [
          window.setTimeout(() => {
            setPlacedCount(goalCellCount);
            setSettled(true);
          }, GOAL_START_HOLD_MS),
        ]
      : [
          ...goalShipCells.map((_, index) =>
            window.setTimeout(
              () => setPlacedCount(index + 1),
              GOAL_START_HOLD_MS + index * GOAL_PLACE_INTERVAL_MS,
            ),
          ),
          window.setTimeout(
            () => setCelebrating(true),
            GOAL_START_HOLD_MS + goalCellCount * GOAL_PLACE_INTERVAL_MS,
          ),
        ];
    return () => {
      for (const timer of timers) {
        window.clearTimeout(timer);
      }
    };
  }, [settled]);

  const completed = celebrating || settled;
  const marks = useMemo(() => createGoalMarks(placedCount), [placedCount]);
  const view = useMemo(
    () =>
      createFleetPuzzleBoardView(
        goalFigure.board,
        completed ? fillFleetPuzzleBlanks(marks) : marks,
      ),
    [marks, completed],
  );
  const operation = useMemo(
    () => (settled ? null : createPlacedOperation(placedCount)),
    [settled, placedCount],
  );
  const shipDecision = useShipDecision({
    board: goalFigure.board,
    committedMarks: marks,
    operation,
    playing: !completed,
    round: replayCount,
  });

  const finishCelebration = useCallback(() => {
    setCelebrating(false);
    setSettled(true);
  }, []);

  function skipToGoal() {
    setPlacedCount(goalCellCount);
    setCelebrating(false);
    setSettled(true);
  }

  function replay() {
    setReplayCount((current) => current + 1);
    setPlacedCount(0);
    setCelebrating(false);
    setSettled(false);
  }

  return (
    <HowToPlayGoalFrame
      board={
        <div className="rounded-lg bg-(--sea-ground) p-2" style={seaColorStyle}>
          <FleetPuzzleClearAnimation
            active={celebrating}
            stepCount={goalClearStepCount}
            onComplete={finishCelebration}
          >
            <HowToPlayFigure
              view={view}
              size="goal"
              clueBandShown
              fleetListShown
              label="ゴールの盤面"
              operation={operation}
              shipDecision={shipDecision}
              completion={completed ? completion : null}
            />
          </FleetPuzzleClearAnimation>
        </div>
      }
      skippable={!settled}
      skipLabel="全部見つけた姿まで飛ばす"
      onSkip={skipToGoal}
      replayable={settled}
      onReplay={replay}
    />
  );
}

export const _private = { GOAL_START_HOLD_MS, GOAL_PLACE_INTERVAL_MS };

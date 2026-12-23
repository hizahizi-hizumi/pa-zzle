import { type ReactNode, useCallback, useEffect, useState } from "react";

import { TutorialCrossFadeIntroScene } from "@/components/TutorialCrossFadeIntroScene";
import { TutorialCue } from "@/components/TutorialCue";
import {
  type TutorialFinish,
  TutorialOverlay,
  type TutorialPlayStart,
  type TutorialStageBoardIntro,
} from "@/components/TutorialOverlay";
import pictogramSvg from "@/games/fleet-puzzle/assets/pictogram.svg?raw";
import { FLEET_PUZZLE_DISPLAY_NAME } from "@/games/fleet-puzzle/display-name";
import { SETTLE_DELAY_MS } from "@/games/fleet-puzzle/play/settle-delay";
import {
  type FleetPuzzleMarks,
  fillFleetPuzzleBlanks,
} from "@/games/fleet-puzzle/puzzle/board";
import { createFleetPuzzleBoardView } from "@/games/fleet-puzzle/puzzle/board-view";
import { paintFleetPuzzleStroke } from "@/games/fleet-puzzle/puzzle/transitions";
import {
  FLEET_PUZZLE_TUTORIAL_PROGRESS_STEP_COUNT,
  type FleetPuzzleTutorialAction,
  type FleetPuzzleTutorialRuleId,
  findFleetPuzzleTutorialHint,
  fleetPuzzleTutorial,
  fleetPuzzleTutorialBoard,
  getFleetPuzzleTutorialProgressRatio,
} from "@/games/fleet-puzzle/tutorial/tutorial";
import { getClearStepCount } from "@/games/fleet-puzzle/ui/board/clear/clear-steps";
import { FleetPuzzleClearAnimation } from "@/games/fleet-puzzle/ui/board/clear/FleetPuzzleClearAnimation";
import { FleetPuzzleBoard } from "@/games/fleet-puzzle/ui/board/FleetPuzzleBoard";
import { FleetPuzzleFleetList } from "@/games/fleet-puzzle/ui/FleetPuzzleFleetList";
import { FleetPuzzleGround } from "@/games/fleet-puzzle/ui/FleetPuzzleGround";
import { FleetPuzzleHowToPlayDialog } from "@/games/fleet-puzzle/ui/FleetPuzzleHowToPlayDialog";
import {
  completeTutorial,
  finishTutorialIntro,
  getTutorialMessage,
  getTutorialSituation,
  performTutorialAction,
  startTutorial,
  type TutorialProgress,
} from "@/games/tutorial";

type FleetPuzzleTutorialProgress = TutorialProgress<
  FleetPuzzleTutorialRuleId,
  FleetPuzzleMarks
>;

type FleetPuzzleTutorialProps = {
  open: boolean;
  playStart?: TutorialPlayStart;
  initialProgress?: FleetPuzzleTutorialProgress;
  onClose: () => void;
};

const goalCompletion = { mistCellIndices: [], originCellIndex: 0 } as const;

const goalMarks = fillFleetPuzzleBlanks(fleetPuzzleTutorial.goal());

const goalView = createFleetPuzzleBoardView(
  fleetPuzzleTutorialBoard,
  goalMarks,
);

const pointer = (
  <span aria-hidden="true" className="pointer-events-none absolute inset-1">
    <TutorialCue kind="pointer" placement="center" recallId={null} />
  </span>
);

export function FleetPuzzleTutorial({
  open,
  playStart,
  initialProgress,
  onClose,
}: FleetPuzzleTutorialProps) {
  const [progress, setProgress] = useState<FleetPuzzleTutorialProgress>(
    () => initialProgress ?? startTutorial(fleetPuzzleTutorial),
  );
  const [strokeCellIndices, setStrokeCellIndices] = useState<
    readonly number[] | null
  >(null);
  const [settledProgress, setSettledProgress] =
    useState<FleetPuzzleTutorialProgress | null>(null);
  const [hintedProgress, setHintedProgress] =
    useState<FleetPuzzleTutorialProgress | null>(null);

  const { boardState: marks, phase, violated } = progress;
  const { step } = getTutorialSituation(fleetPuzzleTutorial, progress);
  const playing = phase === "playing";
  const settledMarks = marks.map((mark, cellIndex) =>
    mark === "ship" && settledProgress?.boardState[cellIndex] !== "ship"
      ? null
      : mark,
  );
  const hintRequestable = playing && step === null && !violated;
  const hint =
    hintRequestable && hintedProgress === progress
      ? findFleetPuzzleTutorialHint(marks)
      : null;

  // 海へ押し進める途中の船に知らせを反応させない。
  useEffect(() => {
    const timer = window.setTimeout(
      () => setSettledProgress(progress),
      SETTLE_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [progress]);

  const handleClearAnimationComplete = useCallback(() => {
    setProgress(completeTutorial);
  }, []);

  function perform(action: FleetPuzzleTutorialAction): void {
    setProgress(performTutorialAction(fleetPuzzleTutorial, progress, action));
  }

  function handleEndStroke(cellIndices: readonly number[]): void {
    setStrokeCellIndices(null);
    perform({ type: "stroke", cellIndices });
  }

  function restart(): void {
    setStrokeCellIndices(null);
    setSettledProgress(null);
    setHintedProgress(null);
    setProgress(startTutorial(fleetPuzzleTutorial));
  }

  function handleRestart(): void {
    restart();
    setProgress(finishTutorialIntro);
  }

  function handleClose(): void {
    restart();
    onClose();
  }

  function handleStartPlay(): void {
    restart();
    playStart?.onStart();
  }

  function listCuedCells(): readonly number[] {
    if (!playing) {
      return [];
    }
    if (hint !== null) {
      return [hint.cellIndex];
    }
    return step?.goal.type === "place-ships"
      ? step.goal.cellIndices.filter((cellIndex) => marks[cellIndex] !== "ship")
      : [];
  }

  const completed = phase === "solved" || phase === "completed";
  const shownMarks =
    strokeCellIndices === null
      ? marks
      : paintFleetPuzzleStroke(
          fleetPuzzleTutorialBoard,
          marks,
          strokeCellIndices,
        );
  const view = completed
    ? goalView
    : createFleetPuzzleBoardView(
        fleetPuzzleTutorialBoard,
        shownMarks,
        settledMarks,
      );
  const cellOverlays: ReadonlyMap<number, ReactNode> = new Map(
    listCuedCells().map((cellIndex) => [cellIndex, pointer]),
  );

  function renderBoard({
    scene,
    playing: introPlaying,
    onSceneEnd,
  }: TutorialStageBoardIntro) {
    return (
      <div className="flex w-[min(100cqw,100cqh-3rem,28rem)] flex-col items-center gap-3">
        <div className="aspect-square w-full">
          <FleetPuzzleClearAnimation
            active={phase === "solved"}
            stepCount={getClearStepCount(fleetPuzzleTutorialBoard.fleet.length)}
            onComplete={handleClearAnimationComplete}
          >
            <TutorialCrossFadeIntroScene
              scene={scene}
              playing={introPlaying}
              onSceneEnd={onSceneEnd}
            >
              {(showsGoal) => (
                <FleetPuzzleBoard
                  view={showsGoal ? goalView : view}
                  completion={showsGoal || completed ? goalCompletion : null}
                  interactionDisabled={!playing}
                  cellOverlays={showsGoal ? undefined : cellOverlays}
                  clueOverlay={
                    !showsGoal && playing && step?.goal.type === "fill-line"
                      ? { line: step.goal.line, overlay: pointer }
                      : null
                  }
                  onTraceStroke={setStrokeCellIndices}
                  onEndStroke={handleEndStroke}
                  onCancelStroke={() => setStrokeCellIndices(null)}
                  onPressClue={(line) => perform({ type: "fill-line", line })}
                />
              )}
            </TutorialCrossFadeIntroScene>
          </FleetPuzzleClearAnimation>
        </div>
        <FleetPuzzleFleetList fleet={view.fleet} />
      </div>
    );
  }

  const finish: TutorialFinish = playStart
    ? {
        entry: "home",
        difficulty: playStart.difficulty,
        onStartPlay: handleStartPlay,
      }
    : { entry: "play", onReturnToPlay: handleClose };

  return (
    <TutorialOverlay
      presentation="stage"
      open={open}
      title={FLEET_PUZZLE_DISPLAY_NAME}
      pictogramSvg={pictogramSvg}
      background={<FleetPuzzleGround />}
      intro={fleetPuzzleTutorial.intro}
      recap={fleetPuzzleTutorial.rules.map((rule) => rule.label)}
      message={
        hint?.message ??
        getTutorialMessage(fleetPuzzleTutorial, progress, {
          entry: finish.entry,
          violationSettled: settledProgress === progress,
        })
      }
      phase={phase}
      progress={
        playing || phase === "intro"
          ? getFleetPuzzleTutorialProgressRatio(marks)
          : 1
      }
      progressStepCount={FLEET_PUZZLE_TUTORIAL_PROGRESS_STEP_COUNT}
      finish={finish}
      renderBoard={renderBoard}
      onIntroEnd={() => setProgress(finishTutorialIntro)}
      onRestart={handleRestart}
      renderHowToPlayDialog={(control) => (
        <FleetPuzzleHowToPlayDialog {...control} />
      )}
      onRequestHint={
        hintRequestable && hint === null
          ? () => setHintedProgress(progress)
          : null
      }
      onClose={handleClose}
    />
  );
}

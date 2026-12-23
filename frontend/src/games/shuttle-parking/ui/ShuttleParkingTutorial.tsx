import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { TutorialCrossFadeIntroScene } from "@/components/TutorialCrossFadeIntroScene";
import { TutorialCue } from "@/components/TutorialCue";
import {
  type TutorialFinish,
  TutorialOverlay,
  type TutorialPlayStart,
  type TutorialStageBoardIntro,
} from "@/components/TutorialOverlay";
import { UndoButton } from "@/components/UndoButton";
import type { GameProgress } from "@/games/play";
import pictogramSvg from "@/games/shuttle-parking/assets/pictogram.svg?raw";
import { SHUTTLE_PARKING_DISPLAY_NAME } from "@/games/shuttle-parking/display-name";
import { createShuttleParkingExitTimeline } from "@/games/shuttle-parking/play/exit-timeline";
import type { ShuttleParkingOperation } from "@/games/shuttle-parking/play/use-shuttle-parking-play";
import type { ShuttleParkingCarId } from "@/games/shuttle-parking/puzzle/lot";
import {
  canUndoShuttleParkingTutorial,
  findShuttleParkingTutorialHintCarId,
  getShuttleParkingTutorialProgressRatio,
  getShuttleParkingTutorialStepCarId,
  isShuttleParkingTutorialStuck,
  SHUTTLE_PARKING_TUTORIAL_PROGRESS_STEP_COUNT,
  type ShuttleParkingTutorialBoardState,
  type ShuttleParkingTutorialRuleId,
  shuttleParkingTutorial,
  shuttleParkingTutorialProblem,
} from "@/games/shuttle-parking/tutorial/tutorial";
import { ShuttleParkingScene } from "@/games/shuttle-parking/ui/board/ShuttleParkingScene";
import { ShuttleParkingGround } from "@/games/shuttle-parking/ui/ShuttleParkingGround";
import { ShuttleParkingHowToPlayDialog } from "@/games/shuttle-parking/ui/ShuttleParkingHowToPlayDialog";
import { useShuttleParkingSoundEffects } from "@/games/shuttle-parking/ui/use-shuttle-parking-sound-effects";
import {
  completeTutorial,
  finishTutorialIntro,
  getTutorialMessage,
  getTutorialSituation,
  performTutorialAction,
  startTutorial,
  type TutorialProgress,
} from "@/games/tutorial";
import { prefersReducedMotion } from "@/lib/motion";

type ShuttleParkingTutorialProgress = TutorialProgress<
  ShuttleParkingTutorialRuleId,
  ShuttleParkingTutorialBoardState
>;

type ShuttleParkingTutorialProps = {
  open: boolean;
  playStart?: TutorialPlayStart;
  initialProgress?: ShuttleParkingTutorialProgress;
  onClose: () => void;
};

const goalBoard = shuttleParkingTutorial.goal();

/** 解けた盤面の演出の間も、本番と同じくクリアの音を鳴らす。 */
const gameProgressByPhase = {
  intro: "playing",
  playing: "playing",
  solved: "clearing",
  completed: "result",
} as const satisfies Record<
  ShuttleParkingTutorialProgress["phase"],
  GameProgress
>;

function createOperation(
  board: ShuttleParkingTutorialBoardState,
  exitStartedAt: number,
): ShuttleParkingOperation | null {
  const move = board.lastMove;
  switch (move?.type) {
    case "exited":
      return {
        id: move.id,
        type: "exited",
        carId: move.carId,
        side: move.side,
        timeline: createShuttleParkingExitTimeline(
          move.before,
          move.carId,
          move.events,
        ),
        startedAt: exitStartedAt,
      };
    case "blocked": {
      const { type: _, ...block } = move;
      return { ...block, type: "blocked" };
    }
    default:
      return null;
  }
}

export function ShuttleParkingTutorial({
  open,
  playStart,
  initialProgress,
  onClose,
}: ShuttleParkingTutorialProps) {
  const [progress, setProgress] = useState<ShuttleParkingTutorialProgress>(
    () => initialProgress ?? startTutorial(shuttleParkingTutorial),
  );
  const [progressBeforeExit, setProgressBeforeExit] =
    useState<ShuttleParkingTutorialProgress | null>(null);
  const [hintRequestedProgress, setHintRequestedProgress] =
    useState<ShuttleParkingTutorialProgress | null>(null);
  const [recall, setRecall] = useState<{
    progress: ShuttleParkingTutorialProgress;
    id: number;
  } | null>(null);
  const exitTimerRef = useRef<number | null>(null);
  const [exitStartedAt, setExitStartedAt] = useState(0);
  const situation = getTutorialSituation(shuttleParkingTutorial, progress);
  const guiding = situation.step !== null;
  const solving = progress.phase === "playing";
  const requestedHintShown = !guiding && hintRequestedProgress === progress;
  const recallId = recall?.progress === progress ? recall.id : null;
  const shownProgress = progressBeforeExit ?? progress;
  // 作り直すと、鳴る前の音の予約も作り直される。
  const operation = useMemo(
    () => createOperation(progress.boardState, exitStartedAt),
    [progress.boardState, exitStartedAt],
  );
  useShuttleParkingSoundEffects(operation, gameProgressByPhase[progress.phase]);

  useEffect(
    () => () => {
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
      }
    },
    [],
  );

  const handleClearAnimationComplete = useCallback(() => {
    setProgress(completeTutorial);
  }, []);

  function handleExitCar(carId: ShuttleParkingCarId): void {
    const next = performTutorialAction(shuttleParkingTutorial, progress, {
      type: "exit",
      carId,
    });
    if (next === progress) return;
    const startedAt = Date.now();
    setExitStartedAt(startedAt);
    setProgress(next);
    const move = next.boardState.lastMove;
    if (move?.type === "off-step") {
      setRecall((current) => ({
        progress: next,
        id: current === null ? 0 : current.id + 1,
      }));
    }
    if (move?.type !== "exited" || prefersReducedMotion()) return;
    // 乗車と出発を見せ終えるまで、一言と進み具合を出す前の手順のまま保つ。
    setProgressBeforeExit((held) => held ?? { ...progress, violated: false });
    if (exitTimerRef.current !== null) {
      window.clearTimeout(exitTimerRef.current);
    }
    const operationTimeline = createOperation(next.boardState, startedAt);
    exitTimerRef.current = window.setTimeout(
      () => setProgressBeforeExit(null),
      operationTimeline?.type === "exited"
        ? operationTimeline.timeline.durationMs
        : 0,
    );
  }

  function handleUndo(): void {
    setProgress((current) =>
      performTutorialAction(shuttleParkingTutorial, current, { type: "undo" }),
    );
  }

  function reset(): void {
    if (exitTimerRef.current !== null) {
      window.clearTimeout(exitTimerRef.current);
    }
    setProgressBeforeExit(null);
    setHintRequestedProgress(null);
    setRecall(null);
    setProgress(startTutorial(shuttleParkingTutorial));
  }

  function handleRestart(): void {
    reset();
    setProgress(finishTutorialIntro);
  }

  function handleClose(): void {
    reset();
    onClose();
  }

  function handleStartPlay(): void {
    reset();
    playStart?.onStart();
  }

  const finish: TutorialFinish = playStart
    ? {
        entry: "home",
        difficulty: playStart.difficulty,
        onStartPlay: handleStartPlay,
      }
    : { entry: "play", onReturnToPlay: handleClose };

  const message = getTutorialMessage(shuttleParkingTutorial, shownProgress, {
    entry: finish.entry,
    // 1回のタップで決まる手なので、一瞬だけ違反になる途中の状態は無い。
    violationSettled: true,
  });

  const guidedExitShowing =
    progressBeforeExit !== null &&
    getTutorialSituation(shuttleParkingTutorial, progressBeforeExit).step !==
      null;
  const stepCarId = getShuttleParkingTutorialStepCarId(
    getTutorialSituation(shuttleParkingTutorial, shownProgress),
  );
  const undoCued =
    solving &&
    progressBeforeExit === null &&
    isShuttleParkingTutorialStuck(progress.boardState);
  const cueCarId =
    !solving || progressBeforeExit !== null
      ? null
      : guiding
        ? stepCarId
        : requestedHintShown
          ? findShuttleParkingTutorialHintCarId(progress.boardState)
          : null;

  function renderBoard({
    scene,
    playing,
    onSceneEnd,
  }: TutorialStageBoardIntro) {
    return (
      <TutorialCrossFadeIntroScene
        scene={scene}
        playing={playing}
        onSceneEnd={onSceneEnd}
      >
        {(showsGoal) => (
          <div className="mx-auto flex size-full max-w-md flex-col">
            <ShuttleParkingScene
              problem={shuttleParkingTutorialProblem}
              state={showsGoal ? goalBoard.state : progress.boardState.state}
              operation={showsGoal ? null : operation}
              interactionDisabled={showsGoal || !solving || guidedExitShowing}
              onExitCar={handleExitCar}
              renderCarOverlay={(carId) =>
                !showsGoal && carId === cueCarId ? (
                  <TutorialCue
                    kind="pointer"
                    placement="center"
                    recallId={recallId}
                  />
                ) : null
              }
              leadingAction={
                <span className="relative inline-flex rounded-full">
                  <UndoButton
                    disabled={
                      showsGoal ||
                      !solving ||
                      !canUndoShuttleParkingTutorial(progress.boardState)
                    }
                    onUndo={handleUndo}
                  />
                  {!showsGoal && undoCued ? (
                    <TutorialCue kind="pointer" recallId={null} />
                  ) : null}
                </span>
              }
              clearing={!showsGoal && progress.phase === "solved"}
              onClearAnimationComplete={handleClearAnimationComplete}
            />
          </div>
        )}
      </TutorialCrossFadeIntroScene>
    );
  }

  return (
    <TutorialOverlay
      presentation="stage"
      open={open}
      title={SHUTTLE_PARKING_DISPLAY_NAME}
      pictogramSvg={pictogramSvg}
      background={<ShuttleParkingGround />}
      intro={shuttleParkingTutorial.intro}
      recap={shuttleParkingTutorial.rules.map((rule) => rule.label)}
      message={message}
      phase={shownProgress.phase}
      progress={
        shownProgress.phase === "solved" || shownProgress.phase === "completed"
          ? 1
          : getShuttleParkingTutorialProgressRatio(shownProgress.boardState)
      }
      progressStepCount={SHUTTLE_PARKING_TUTORIAL_PROGRESS_STEP_COUNT}
      finish={finish}
      renderBoard={renderBoard}
      onIntroEnd={() => setProgress(finishTutorialIntro)}
      onRestart={handleRestart}
      renderHowToPlayDialog={(control) => (
        <ShuttleParkingHowToPlayDialog {...control} />
      )}
      onRequestHint={
        solving && !guiding && !requestedHintShown && !undoCued
          ? () => setHintRequestedProgress(progress)
          : null
      }
      onClose={handleClose}
    />
  );
}

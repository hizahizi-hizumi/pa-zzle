import { useCallback, useLayoutEffect, useRef, useState } from "react";

import { TutorialCrossFadeIntroScene } from "@/components/TutorialCrossFadeIntroScene";
import { TutorialCue } from "@/components/TutorialCue";
import {
  type TutorialFinish,
  TutorialOverlay,
  type TutorialPlayStart,
  type TutorialStageBoardIntro,
} from "@/components/TutorialOverlay";
import type { PipePuzzleOperation } from "@/games/pipe-puzzle/play/operation";
import type { PipePuzzleBoardState } from "@/games/pipe-puzzle/puzzle/board";
import {
  findPipePuzzleTutorialHint,
  PIPE_PUZZLE_TUTORIAL_PROGRESS_STEP_COUNT,
  type PipePuzzleTutorialRuleId,
  pipePuzzleTutorial,
  pipePuzzleTutorialBoard,
} from "@/games/pipe-puzzle/tutorial/tutorial";
import { PipePuzzleClearAnimation } from "@/games/pipe-puzzle/ui/board/clear/PipePuzzleClearAnimation";
import { PipePuzzleBoard } from "@/games/pipe-puzzle/ui/board/PipePuzzleBoard";
import { PipePuzzleHowToPlayDialog } from "@/games/pipe-puzzle/ui/PipePuzzleHowToPlayDialog";
import { pipePuzzleGameIdentity } from "@/games/pipe-puzzle/ui/pipe-puzzle-game-identity";
import { usePipePuzzleSoundEffects } from "@/games/pipe-puzzle/ui/use-pipe-puzzle-sound-effects";
import type { GameProgress } from "@/games/play";
import {
  completeTutorial,
  finishTutorialIntro,
  getTutorialMessage,
  getTutorialSituation,
  performTutorialAction,
  startTutorial,
  type TutorialPhase,
  type TutorialProgress,
} from "@/games/tutorial";

type PipePuzzleTutorialProgress = TutorialProgress<
  PipePuzzleTutorialRuleId,
  PipePuzzleBoardState
>;

type PipePuzzleTutorialProps = {
  open: boolean;
  playStart?: TutorialPlayStart;
  initialProgress?: PipePuzzleTutorialProgress;
  onClose: () => void;
};

const soundProgressByPhase = {
  intro: "playing",
  playing: "playing",
  solved: "clearing",
  completed: "result",
} as const satisfies Record<TutorialPhase, GameProgress>;

const goalBoardState = pipePuzzleTutorial.goal();

export function PipePuzzleTutorial({
  open,
  playStart,
  initialProgress,
  onClose,
}: PipePuzzleTutorialProps) {
  const [progress, setProgress] = useState<PipePuzzleTutorialProgress>(
    () => initialProgress ?? startTutorial(pipePuzzleTutorial),
  );
  // 前の指を離す前に触れたマスは、前のマスを押す前の描画の関数で知らされるので、描いた進み具合ではなく最新の進み具合から進める。
  const latestProgressRef = useRef(progress);
  useLayoutEffect(() => {
    latestProgressRef.current = progress;
  }, [progress]);
  const [hintRequestedProgress, setHintRequestedProgress] =
    useState<PipePuzzleTutorialProgress | null>(null);
  const [recall, setRecall] = useState<{
    progress: PipePuzzleTutorialProgress;
    id: number;
  } | null>(null);
  const recallIdRef = useRef(0);
  const [operation, setOperation] = useState<PipePuzzleOperation | null>(null);
  // 開き直しても同じ操作とみなされないよう、もう一度始めても数え直さない。
  const operationIdRef = useRef(0);

  usePipePuzzleSoundEffects(operation, soundProgressByPhase[progress.phase]);

  const { boardState } = progress;
  const playing = progress.phase === "playing";
  const solved = progress.phase === "solved" || progress.phase === "completed";
  const { step } = getTutorialSituation(pipePuzzleTutorial, progress);
  const hintRequestable = playing && step === null;
  const hint =
    hintRequestable && hintRequestedProgress === progress
      ? findPipePuzzleTutorialHint(boardState)
      : null;
  const cuedCellIndex = playing
    ? (step?.cellIndex ?? hint?.cellIndex ?? null)
    : null;

  const handleClearAnimationComplete = useCallback(() => {
    setProgress(completeTutorial);
  }, []);

  function handlePressCell(cellIndex: number): void {
    const current = latestProgressRef.current;
    const next = performTutorialAction(pipePuzzleTutorial, current, {
      cellIndex,
    });
    if (next === current) {
      recallIdRef.current += 1;
      setRecall({ progress: current, id: recallIdRef.current });
      return;
    }
    latestProgressRef.current = next;
    operationIdRef.current += 1;
    setOperation({ id: operationIdRef.current, kind: "turned", cellIndex });
    setProgress(next);
  }

  function reset(): void {
    setHintRequestedProgress(null);
    setRecall(null);
    setOperation(null);
    setProgress(startTutorial(pipePuzzleTutorial));
  }

  function handleRestart(): void {
    reset();
    setProgress(finishTutorialIntro);
  }

  function handleClose(): void {
    reset();
    onClose();
  }

  const finish: TutorialFinish = playStart
    ? {
        entry: "home",
        difficulty: playStart.difficulty,
        onStartPlay() {
          reset();
          playStart.onStart();
        },
      }
    : { entry: "play", onReturnToPlay: handleClose };

  function renderCue() {
    return (
      <span
        aria-hidden="true"
        data-cell-cue=""
        className="pointer-events-none absolute inset-1"
      >
        <TutorialCue
          kind="pointer"
          placement="center"
          recallId={recall?.progress === progress ? recall.id : null}
          ground="light"
        />
      </span>
    );
  }

  function renderBoard({
    scene,
    playing: introPlaying,
    onSceneEnd,
  }: TutorialStageBoardIntro) {
    return (
      <div className="aspect-square w-[min(100cqw,100cqh,28rem)] p-2">
        <PipePuzzleClearAnimation
          solved={solved}
          clearing={progress.phase === "solved"}
          board={pipePuzzleTutorialBoard}
          turns={boardState.turns}
          onComplete={handleClearAnimationComplete}
        >
          <TutorialCrossFadeIntroScene
            scene={scene}
            playing={introPlaying}
            onSceneEnd={onSceneEnd}
          >
            {(showsGoal) => (
              <PipePuzzleBoard
                board={pipePuzzleTutorialBoard}
                boardState={showsGoal ? goalBoardState : boardState}
                interactionDisabled={showsGoal || !playing}
                solved={showsGoal || solved}
                cellOverlays={
                  showsGoal || cuedCellIndex === null
                    ? undefined
                    : new Map([[cuedCellIndex, renderCue()]])
                }
                onPressCell={handlePressCell}
              />
            )}
          </TutorialCrossFadeIntroScene>
        </PipePuzzleClearAnimation>
      </div>
    );
  }

  return (
    <TutorialOverlay
      open={open}
      game={pipePuzzleGameIdentity}
      intro={pipePuzzleTutorial.intro}
      recap={pipePuzzleTutorial.rules.map((rule) => rule.label)}
      message={
        hint?.message ??
        getTutorialMessage(pipePuzzleTutorial, progress, {
          entry: finish.entry,
          violationSettled: true,
        })
      }
      phase={progress.phase}
      progress={
        solved
          ? 1
          : progress.stepIndex / PIPE_PUZZLE_TUTORIAL_PROGRESS_STEP_COUNT
      }
      progressStepCount={PIPE_PUZZLE_TUTORIAL_PROGRESS_STEP_COUNT}
      finish={finish}
      renderBoard={renderBoard}
      onIntroEnd={() => setProgress(finishTutorialIntro)}
      onRestart={handleRestart}
      renderHowToPlayDialog={(control) => (
        <PipePuzzleHowToPlayDialog {...control} />
      )}
      onRequestHint={
        hintRequestable && hint === null
          ? () => setHintRequestedProgress(progress)
          : null
      }
      onClose={handleClose}
    />
  );
}

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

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

/** 回したパイプに水が流れたのを見届けてから、次の一言と、次に回すパイプの印へ替える。 */
const NEXT_STEP_DELAY_MS = 900;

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
  const [finishedStep, setFinishedStep] = useState<{
    progress: PipePuzzleTutorialProgress;
    previous: PipePuzzleTutorialProgress;
  } | null>(null);
  const [lingerEndedProgress, setLingerEndedProgress] =
    useState<PipePuzzleTutorialProgress | null>(null);
  // 手の結果を見せている間に押されたことを、描き直す前の関数からも見分ける。
  const lingeringProgressRef = useRef<PipePuzzleTutorialProgress | null>(null);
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
  const lingering =
    playing &&
    finishedStep?.progress === progress &&
    lingerEndedProgress !== progress;
  // 答えの向きになった後に、まだ合っていないと言い続けないよう、手順の一言へ戻す。
  const shownProgress = lingering
    ? { ...finishedStep.previous, violated: false }
    : progress;
  const { step } = getTutorialSituation(pipePuzzleTutorial, progress);
  const hintRequestable = playing && step === null && !lingering;
  const hint =
    hintRequestable && hintRequestedProgress === progress
      ? findPipePuzzleTutorialHint(boardState)
      : null;
  const cuedCellIndex =
    playing && !lingering ? (step?.cellIndex ?? hint?.cellIndex ?? null) : null;
  const acknowledgedCellIndex = lingering
    ? (operation?.cellIndex ?? null)
    : null;

  useEffect(() => {
    if (!open || !lingering) {
      return;
    }
    const timer = window.setTimeout(() => {
      lingeringProgressRef.current = null;
      setLingerEndedProgress(progress);
    }, NEXT_STEP_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [open, progress, lingering]);

  const handleClearAnimationComplete = useCallback(() => {
    setProgress(completeTutorial);
  }, []);

  function handlePressCell(cellIndex: number): void {
    const current = latestProgressRef.current;
    // 続けて押しても、決まったばかりのパイプを回し過ぎないよう、結果を見せている間は受けない。
    if (lingeringProgressRef.current === current) {
      return;
    }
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
    if (next.stepIndex !== current.stepIndex) {
      lingeringProgressRef.current = next;
      setFinishedStep({ progress: next, previous: current });
    }
    setProgress(next);
  }

  function reset(): void {
    lingeringProgressRef.current = null;
    setFinishedStep(null);
    setLingerEndedProgress(null);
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

  function renderOverlay() {
    return acknowledgedCellIndex === null ? (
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
    ) : (
      <span aria-hidden="true" className="pointer-events-none absolute inset-1">
        <TutorialCue
          kind="acknowledgement"
          id={acknowledgedCellIndex}
          ground="light"
        />
      </span>
    );
  }

  const overlaidCellIndex = acknowledgedCellIndex ?? cuedCellIndex;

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
                // 始まりの盤面へ替えるときに、全部のパイプを回す動きを流さない。
                key={showsGoal ? "goal" : "playing"}
                board={pipePuzzleTutorialBoard}
                boardState={showsGoal ? goalBoardState : boardState}
                interactionDisabled={showsGoal || !playing}
                solved={showsGoal || solved}
                cellOverlays={
                  showsGoal || overlaidCellIndex === null
                    ? undefined
                    : new Map([[overlaidCellIndex, renderOverlay()]])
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
        getTutorialMessage(pipePuzzleTutorial, shownProgress, {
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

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
import { TutorialSpotlight } from "@/components/TutorialSpotlight";
import type { PipePuzzleOperation } from "@/games/pipe-puzzle/play/operation";
import {
  findPipePuzzleNeighborCell,
  type PipePuzzleBoardState,
} from "@/games/pipe-puzzle/puzzle/board";
import {
  type PipeDirection,
  pipeDirections,
} from "@/games/pipe-puzzle/puzzle/pipe";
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
import { cn } from "@/lib/utils";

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

/** 薄めた隣のマスの口は、つなぎ目を隠すために境目をわずかに越えて描かれる。その先だけが濃いまま残らないよう、その側を縮めて抜く。 */
const spotlightSideClassNames = {
  up: "top-[1.5%]",
  right: "right-[1.5%]",
  down: "bottom-[1.5%]",
  left: "left-[1.5%]",
} as const satisfies Record<PipeDirection, string>;

function getSpotlightClassName(
  cellIndex: number,
  spotlitCellIndices: readonly number[],
): string {
  return cn(
    "inset-0",
    pipeDirections.map((direction) => {
      const neighbor = findPipePuzzleNeighborCell(
        pipePuzzleTutorialBoard,
        cellIndex,
        direction,
      );
      return (
        neighbor !== null &&
        !spotlitCellIndices.includes(neighbor) &&
        spotlightSideClassNames[direction]
      );
    }),
  );
}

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
  const settledCellIndexRef = useRef<number | null>(null);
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
  const [attempt, setAttempt] = useState(0);

  const { skipClearSound } = usePipePuzzleSoundEffects(
    operation,
    soundProgressByPhase[progress.phase],
  );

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
  const shownStep = playing
    ? getTutorialSituation(pipePuzzleTutorial, shownProgress).step
    : null;
  const reading = shownStep ?? hint;
  const spotlitCellIndices =
    reading === null || reading.decidingCellIndices.length === 0
      ? []
      : [reading.cellIndex, ...reading.decidingCellIndices];
  const spotlighting = spotlitCellIndices.length > 0;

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

  function recallCue(current: PipePuzzleTutorialProgress): void {
    recallIdRef.current += 1;
    setRecall({ progress: current, id: recallIdRef.current });
  }

  function handlePressCell(cellIndex: number): void {
    const current = latestProgressRef.current;
    const settling = lingeringProgressRef.current === current;
    // 続けて押しても、決まったばかりのパイプを回し過ぎないよう、手の合図だけをもう一度返す。
    if (settling && cellIndex === settledCellIndexRef.current) {
      recallCue(current);
      return;
    }
    const next = performTutorialAction(pipePuzzleTutorial, current, {
      cellIndex,
    });
    if (settling) {
      lingeringProgressRef.current = null;
      setLingerEndedProgress(current);
    }
    if (next === current) {
      recallCue(current);
      return;
    }
    latestProgressRef.current = next;
    operationIdRef.current += 1;
    setOperation({ id: operationIdRef.current, kind: "turned", cellIndex });
    if (next.stepIndex !== current.stepIndex) {
      lingeringProgressRef.current = next;
      settledCellIndexRef.current = cellIndex;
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
    setAttempt((current) => current + 1);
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

  const recallId = recall?.progress === progress ? recall.id : null;

  function renderCue(cellIndex: number) {
    if (cellIndex === acknowledgedCellIndex) {
      return (
        <span className="absolute inset-1">
          <TutorialCue
            kind="acknowledgement"
            id={recallId ?? 0}
            ground="light"
          />
        </span>
      );
    }
    return cellIndex === cuedCellIndex ? (
      <span data-cell-cue="" className="absolute inset-1">
        <TutorialCue
          kind="pointer"
          placement="center"
          recallId={recallId}
          ground="light"
        />
      </span>
    ) : null;
  }

  const overlaidCellIndices = [
    acknowledgedCellIndex,
    cuedCellIndex,
    ...spotlitCellIndices,
  ].filter((cellIndex) => cellIndex !== null);
  const cellOverlays = new Map(
    overlaidCellIndices.map((cellIndex) => [
      cellIndex,
      <span
        key="tutorial"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
      >
        <TutorialSpotlight
          active={spotlitCellIndices.includes(cellIndex)}
          className={getSpotlightClassName(cellIndex, spotlitCellIndices)}
        />
        {renderCue(cellIndex)}
      </span>,
    ]),
  );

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
          onSkip={skipClearSound}
          onComplete={handleClearAnimationComplete}
        >
          <TutorialCrossFadeIntroScene
            scene={scene}
            playing={introPlaying}
            onSceneEnd={onSceneEnd}
          >
            {(showsGoal) => (
              <PipePuzzleBoard
                // 始まりの盤面へ替えるときに、全部のパイプを回す動きと、解けた盤面の水の色を残さない。
                key={showsGoal ? "goal" : `playing-${attempt}`}
                board={pipePuzzleTutorialBoard}
                boardState={showsGoal ? goalBoardState : boardState}
                interactionDisabled={showsGoal || !playing}
                solved={showsGoal || solved}
                cellOverlays={showsGoal ? undefined : cellOverlays}
                spotlighting={spotlighting && !showsGoal}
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
      spotlighting={spotlighting}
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

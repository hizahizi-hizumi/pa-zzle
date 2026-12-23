import {
  type ReactNode,
  useCallback,
  useEffect,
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
import pictogramSvg from "@/games/number-snake/assets/pictogram.svg?raw";
import { NUMBER_SNAKE_DISPLAY_NAME } from "@/games/number-snake/display-name";
import {
  findNumberSnakeOperation,
  type NumberSnakeOperation,
} from "@/games/number-snake/play/use-number-snake-play";
import {
  findNumberSnakeTutorialHint,
  findNumberSnakeTutorialViolationFixCellIndex,
  getNumberSnakeTutorialProgressRatio,
  NUMBER_SNAKE_TUTORIAL_PROGRESS_STEP_COUNT,
  type NumberSnakeTutorialAction,
  type NumberSnakeTutorialBoardState,
  type NumberSnakeTutorialRuleId,
  numberSnakeTutorial,
} from "@/games/number-snake/tutorial/tutorial";
import { NumberSnakeClearAnimation } from "@/games/number-snake/ui/board/clear/NumberSnakeClearAnimation";
import { NumberSnakeBoard } from "@/games/number-snake/ui/board/NumberSnakeBoard";
import { NumberSnakeGround } from "@/games/number-snake/ui/NumberSnakeGround";
import { NumberSnakeHowToPlayDialog } from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog";
import { NumberSnakeNumberPad } from "@/games/number-snake/ui/NumberSnakeNumberPad";
import { useNumberSnakeSoundEffects } from "@/games/number-snake/ui/use-number-snake-sound-effects";
import {
  completeTutorial,
  finishTutorialIntro,
  getTutorialMessage,
  getTutorialSituation,
  performTutorialAction,
  startTutorial,
  type TutorialProgress,
} from "@/games/tutorial";

type NumberSnakeTutorialProgress = TutorialProgress<
  NumberSnakeTutorialRuleId,
  NumberSnakeTutorialBoardState
>;

type NumberSnakeTutorialProps = {
  open: boolean;
  playStart?: TutorialPlayStart;
  initialProgress?: NumberSnakeTutorialProgress;
  onClose: () => void;
};

const NEXT_STEP_CUE_DELAY_MS = 900;

const IDLE_HINT_DELAY_MS = 4000;

const goalBoardState = numberSnakeTutorial.goal();

export function NumberSnakeTutorial({
  open,
  playStart,
  initialProgress,
  onClose,
}: NumberSnakeTutorialProps) {
  const [progress, setProgress] = useState<NumberSnakeTutorialProgress>(
    () => initialProgress ?? startTutorial(numberSnakeTutorial),
  );
  const [recall, setRecall] = useState<{
    /** 続けて押されても応え直すよう、押されるたびに増やす。 */
    id: number;
    progress: NumberSnakeTutorialProgress;
  } | null>(null);
  const [idleProgress, setIdleProgress] =
    useState<NumberSnakeTutorialProgress | null>(null);
  const [hintRequestedProgress, setHintRequestedProgress] =
    useState<NumberSnakeTutorialProgress | null>(null);
  // 置いた数字がつながったのを見せる間は、一言と印も終えた手順のままにする。
  const [finishedStep, setFinishedStep] = useState<{
    progress: NumberSnakeTutorialProgress;
    previous: NumberSnakeTutorialProgress;
  } | null>(null);
  const [lingerEndedProgress, setLingerEndedProgress] =
    useState<NumberSnakeTutorialProgress | null>(null);

  const [operation, setOperation] = useState<NumberSnakeOperation | null>(null);
  const nextOperationIdRef = useRef(0);

  const { step } = getTutorialSituation(numberSnakeTutorial, progress);
  const { boardState } = progress;
  const { session } = boardState;
  const playing = progress.phase === "playing";
  useNumberSnakeSoundEffects(
    operation,
    progress.phase === "solved" ? "clearing" : "playing",
    session.puzzleState.length,
  );
  const lingering =
    playing &&
    finishedStep?.progress === progress &&
    lingerEndedProgress !== progress;
  const shownStep =
    lingering && finishedStep
      ? getTutorialSituation(numberSnakeTutorial, finishedStep.previous).step
      : step;

  const searching =
    playing &&
    !lingering &&
    step !== null &&
    !step.marked &&
    !progress.violated;
  const idle = searching && idleProgress === progress;
  const hintRequestable =
    playing && step === null && !lingering && !progress.violated;
  const hint =
    hintRequestable && hintRequestedProgress === progress
      ? findNumberSnakeTutorialHint(boardState)
      : null;
  const violationFixCellIndex =
    playing && progress.violated
      ? findNumberSnakeTutorialViolationFixCellIndex(boardState)
      : null;
  const stepCellIndex =
    playing && !lingering && step !== null && (step.marked || idle)
      ? step.move.cellIndex
      : null;
  const cueCellIndex =
    violationFixCellIndex ?? hint?.cellIndex ?? stepCellIndex;
  const recallId = recall?.progress === progress ? recall.id : null;

  function listSpotlitCellIndices(): readonly number[] {
    if (hint) {
      return hint.reasonCellIndices.length === 0
        ? []
        : [...hint.reasonCellIndices, hint.cellIndex];
    }
    return playing && shownStep && shownStep.reasonCellIndices.length > 0
      ? [...shownStep.reasonCellIndices, shownStep.move.cellIndex]
      : [];
  }
  const spotlitCellIndices = listSpotlitCellIndices();

  useEffect(() => {
    if (!open || !lingering) {
      return;
    }
    const timer = window.setTimeout(
      () => setLingerEndedProgress(progress),
      NEXT_STEP_CUE_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [open, progress, lingering]);

  useEffect(() => {
    if (!open || !searching) {
      return;
    }
    const timer = window.setTimeout(
      () => setIdleProgress(progress),
      IDLE_HINT_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [open, progress, searching]);

  const handleClearAnimationComplete = useCallback(() => {
    setProgress(completeTutorial);
  }, []);

  function perform(action: NumberSnakeTutorialAction): void {
    if (!playing) {
      return;
    }
    const next = performTutorialAction(numberSnakeTutorial, progress, action);
    if (next === progress) {
      setRecall((current) => ({ id: (current?.id ?? 0) + 1, progress }));
      return;
    }
    if (next.stepIndex !== progress.stepIndex) {
      setFinishedStep({ progress: next, previous: progress });
    }
    setOperation(
      findNumberSnakeOperation(
        session.problem.board.size,
        session.puzzleState,
        next.boardState.session.puzzleState,
        nextOperationIdRef.current++,
      ),
    );
    setProgress(next);
  }

  function restart(): void {
    setRecall(null);
    setIdleProgress(null);
    setHintRequestedProgress(null);
    setFinishedStep(null);
    setLingerEndedProgress(null);
    setOperation(null);
    setProgress(startTutorial(numberSnakeTutorial));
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

  function renderCellOverlays(): Map<number, ReactNode> {
    const placedCellIndex = lingering ? boardState.placedCellIndex : null;
    const cellIndices = new Set([
      ...spotlitCellIndices,
      ...[cueCellIndex, placedCellIndex].filter(
        (cellIndex) => cellIndex !== null,
      ),
    ]);
    return new Map(
      [...cellIndices].map((cellIndex) => [
        cellIndex,
        <span
          key={cellIndex}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
        >
          <TutorialSpotlight
            active={spotlitCellIndices.includes(cellIndex)}
            className="inset-0"
          />
          {cellIndex === placedCellIndex && (
            <span
              data-cell-cue="fitted"
              className="absolute inset-[4%] rounded-[24%]"
            >
              <TutorialCue
                kind="acknowledgement"
                id={boardState.moveCount}
                ground="light"
              />
            </span>
          )}
          {cellIndex === cueCellIndex && (
            <span
              data-cell-cue="hint"
              className="absolute inset-[4%] rounded-[24%]"
            >
              <TutorialCue
                kind="pointer"
                placement="center"
                recallId={recallId}
                ground="light"
              />
            </span>
          )}
        </span>,
      ]),
    );
  }

  const finish: TutorialFinish = playStart
    ? {
        entry: "home",
        difficulty: playStart.difficulty,
        onStartPlay: handleStartPlay,
      }
    : { entry: "play", onReturnToPlay: handleClose };

  const message =
    hint?.message ??
    (lingering ? shownStep?.message : null) ??
    getTutorialMessage(numberSnakeTutorial, progress, {
      entry: finish.entry,
      // 1回の操作で1つの数字だけが変わり、途中で一瞬だけ違反になる手が無い。
      violationSettled: true,
    });

  function renderBoard({
    scene,
    playing: scenePlaying,
    onSceneEnd,
  }: TutorialStageBoardIntro) {
    const solving = playing && scene === null;
    const padSession = scene === "goal" ? goalBoardState.session : session;
    return (
      <div className="flex h-[100cqh] w-[100cqw] flex-col items-center justify-center gap-3 py-1">
        <div className="aspect-square w-[min(100cqw-2rem,100cqh-5rem,28rem)]">
          <NumberSnakeClearAnimation
            active={progress.phase === "solved"}
            onComplete={handleClearAnimationComplete}
          >
            <TutorialCrossFadeIntroScene
              scene={scene}
              playing={scenePlaying}
              onSceneEnd={onSceneEnd}
            >
              {(showsGoal) => (
                <NumberSnakeBoard
                  board={session.problem.board}
                  numbers={
                    (showsGoal ? goalBoardState.session : session).puzzleState
                  }
                  selectedNumber={solving ? session.selectedNumber : null}
                  interactionDisabled={!solving}
                  cellOverlays={
                    showsGoal || !solving ? undefined : renderCellOverlays()
                  }
                  spotlightArea={solving && spotlitCellIndices.length > 0}
                  onPressCell={(cellIndex) =>
                    perform({ type: "press", cellIndex })
                  }
                />
              )}
            </TutorialCrossFadeIntroScene>
          </NumberSnakeClearAnimation>
        </div>
        <NumberSnakeNumberPad
          board={session.problem.board}
          numbers={padSession.puzzleState}
          selectedNumber={padSession.selectedNumber}
          interactionDisabled={!solving}
          numberOverlays={
            hint && hint.numberToSelect !== null
              ? new Map([
                  [
                    hint.numberToSelect,
                    <TutorialCue
                      key={hint.numberToSelect}
                      kind="pointer"
                      placement="center"
                      recallId={recallId}
                    />,
                  ],
                ])
              : undefined
          }
          onSelectNumber={(number) => perform({ type: "select", number })}
        />
      </div>
    );
  }

  return (
    <TutorialOverlay
      presentation="stage"
      open={open}
      title={NUMBER_SNAKE_DISPLAY_NAME}
      pictogramSvg={pictogramSvg}
      background={<NumberSnakeGround />}
      intro={numberSnakeTutorial.intro}
      recap={numberSnakeTutorial.rules.map(({ label }) => label)}
      message={message}
      phase={progress.phase}
      spotlighting={spotlitCellIndices.length > 0}
      progress={
        playing || progress.phase === "intro"
          ? getNumberSnakeTutorialProgressRatio(boardState)
          : 1
      }
      progressStepCount={NUMBER_SNAKE_TUTORIAL_PROGRESS_STEP_COUNT}
      finish={finish}
      renderBoard={renderBoard}
      onIntroEnd={() => setProgress(finishTutorialIntro)}
      onRestart={handleRestart}
      renderHowToPlayDialog={(control) => (
        <NumberSnakeHowToPlayDialog {...control} />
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

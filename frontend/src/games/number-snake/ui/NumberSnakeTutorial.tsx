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
  findNumberSnakeTutorialStepMistake,
  findNumberSnakeTutorialViolationFixCellIndex,
  getNumberSnakeTutorialProgressRatio,
  getNumberSnakeTutorialStepCellIndex,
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
  // なぞりは描き直しを待たずに続けて届くので、次の操作を今の姿へ当てるために同じ姿を持つ。
  const progressRef = useRef(progress);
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

  const situation = getTutorialSituation(numberSnakeTutorial, progress);
  const { step } = situation;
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

  const stepMistake =
    playing && !progress.violated
      ? findNumberSnakeTutorialStepMistake(situation, boardState)
      : null;
  const searching =
    playing &&
    !lingering &&
    step !== null &&
    step.mark?.type !== "answer" &&
    !progress.violated &&
    stepMistake === null &&
    session.trace === null;
  const idle = searching && idleProgress === progress;
  const hintRequestable =
    playing && step === null && !lingering && !progress.violated;
  const hint =
    hintRequestable && hintRequestedProgress === progress
      ? findNumberSnakeTutorialHint(boardState)
      : null;
  const violationFixCellIndex =
    playing && progress.violated
      ? findNumberSnakeTutorialViolationFixCellIndex(situation, boardState)
      : null;
  const fixCellIndex = violationFixCellIndex ?? stepMistake?.cellIndex ?? null;
  const stepMark =
    playing && !lingering && fixCellIndex === null ? step?.mark : null;
  const stepCellIndex =
    step !== null && (stepMark?.type === "answer" || idle)
      ? getNumberSnakeTutorialStepCellIndex(step, boardState)
      : null;
  const pointedCellIndex = fixCellIndex ?? hint?.cellIndex ?? stepCellIndex;
  const outlinedCellIndices = (stepMark?.cellIndices ?? []).filter(
    (cellIndex) => cellIndex !== pointedCellIndex,
  );
  const recallId = recall?.progress === progress ? recall.id : null;

  function listSpotlitCellIndices(): readonly number[] {
    if (hint) {
      return hint.reasonCellIndices.length === 0
        ? []
        : [...hint.reasonCellIndices, hint.cellIndex];
    }
    return playing && shownStep ? shownStep.spotlitCellIndices : [];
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

  const changeProgress = useCallback((next: NumberSnakeTutorialProgress) => {
    progressRef.current = next;
    setProgress(next);
  }, []);

  const handleClearAnimationComplete = useCallback(() => {
    changeProgress(completeTutorial(progressRef.current));
  }, [changeProgress]);

  function perform(action: NumberSnakeTutorialAction): void {
    const previous = progressRef.current;
    if (previous.phase !== "playing") {
      return;
    }
    const next = performTutorialAction(numberSnakeTutorial, previous, action);
    if (next === previous) {
      // なぞりの続きは、手順を終えて切ったなぞりの残りなので、手順に無い操作とみなさない。
      if (action.type !== "extendTrace" && action.type !== "endTrace") {
        setRecall((current) => ({
          id: (current?.id ?? 0) + 1,
          progress: previous,
        }));
      }
      return;
    }
    if (next.stepIndex !== previous.stepIndex) {
      setFinishedStep({ progress: next, previous });
    }
    const nextOperation = findNumberSnakeOperation(
      session.problem.board.size,
      previous.boardState.session.puzzleState,
      next.boardState.session.puzzleState,
      nextOperationIdRef.current++,
    );
    if (nextOperation !== null) {
      setOperation(nextOperation);
    }
    changeProgress(next);
  }

  function restart(): void {
    setRecall(null);
    setIdleProgress(null);
    setHintRequestedProgress(null);
    setFinishedStep(null);
    setLingerEndedProgress(null);
    setOperation(null);
    changeProgress(startTutorial(numberSnakeTutorial));
  }

  function handleRestart(): void {
    restart();
    changeProgress(finishTutorialIntro(progressRef.current));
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
      ...outlinedCellIndices,
      ...[pointedCellIndex, placedCellIndex].filter(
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
          {outlinedCellIndices.includes(cellIndex) && (
            <span
              data-cell-cue="choice"
              className="absolute inset-[4%] rounded-[24%]"
            >
              <TutorialCue kind="mark" recallId={recallId} ground="light" />
            </span>
          )}
          {cellIndex === pointedCellIndex && (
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
    stepMistake?.message ??
    (recallId !== null && !progress.violated ? step?.redirection : null) ??
    (lingering ? shownStep?.message : null) ??
    getTutorialMessage(numberSnakeTutorial, progress, {
      entry: finish.entry,
      // なぞる指が通り過ぎるだけの間は、離れた数字を言葉で知らせない。
      violationSettled: session.trace === null,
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
                  trace={{
                    onBegin: (cellIndices) =>
                      perform({ type: "beginTrace", cellIndices }),
                    onExtend: (cellIndices) =>
                      perform({ type: "extendTrace", cellIndices }),
                    onEnd: () => perform({ type: "endTrace" }),
                  }}
                />
              )}
            </TutorialCrossFadeIntroScene>
          </NumberSnakeClearAnimation>
        </div>
        <div className="w-full max-w-112">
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
      onIntroEnd={() =>
        changeProgress(finishTutorialIntro(progressRef.current))
      }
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

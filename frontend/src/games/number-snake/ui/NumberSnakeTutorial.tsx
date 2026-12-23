import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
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
import { getNumberSnakeCellPosition } from "@/games/number-snake/puzzle/board";
import {
  findNumberSnakeTutorialHint,
  findNumberSnakeTutorialStepMistake,
  findNumberSnakeTutorialViolationFixCellIndex,
  getNumberSnakeTutorialProgressRatio,
  getNumberSnakeTutorialRedirection,
  getNumberSnakeTutorialStepCellIndex,
  getNumberSnakeTutorialStepMessage,
  hasNumberSnakeTutorialEmptyTrace,
  listNumberSnakeTutorialTraceCellIndices,
  NUMBER_SNAKE_TUTORIAL_PROGRESS_STEP_COUNT,
  type NumberSnakeTutorialAction,
  type NumberSnakeTutorialBoardState,
  type NumberSnakeTutorialRuleId,
  type NumberSnakeTutorialStep,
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
  type TutorialMessage,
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

/** 始まりのマスから見た、道のマスの位置。 */
function toCueRoute(
  size: number,
  cellIndices: readonly number[],
): readonly { x: number; y: number }[] {
  const positions = cellIndices.map((cellIndex) =>
    getNumberSnakeCellPosition(size, cellIndex),
  );
  const [start] = positions;
  return start
    ? positions.map(({ row, column }) => ({
        x: column - start.column,
        y: row - start.row,
      }))
    : [];
}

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
    operation: NumberSnakeTutorialStep["operation"];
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
  // なぞる指の下に、外す印を出さない。
  const violationFixCellIndex =
    playing && progress.violated && session.trace === null
      ? findNumberSnakeTutorialViolationFixCellIndex(situation, boardState)
      : null;
  const fixCellIndex = violationFixCellIndex ?? stepMistake?.cellIndex ?? null;
  const stepMark =
    playing && !lingering && fixCellIndex === null ? step?.mark : null;
  const recalled = recall?.progress === progress ? recall : null;
  const recallId = recalled?.id ?? null;
  const showsTraceRoute =
    step?.operation === "trace" && searching && (idle || recalled !== null);
  const traceCellIndices = useMemo(
    () =>
      step !== null && showsTraceRoute
        ? listNumberSnakeTutorialTraceCellIndices(step, boardState)
        : [],
    [step, boardState, showsTraceRoute],
  );
  const traceRoute = useMemo(
    () => toCueRoute(session.problem.board.size, traceCellIndices),
    [session.problem.board.size, traceCellIndices],
  );
  const stepCellIndex =
    step?.operation === "press" && (stepMark?.type === "answer" || idle)
      ? getNumberSnakeTutorialStepCellIndex(step, boardState)
      : null;
  const pointedCellIndex = fixCellIndex ?? hint?.cellIndex ?? stepCellIndex;
  const outlinedCellIndices = (stepMark?.cellIndices ?? []).filter(
    (cellIndex) => cellIndex !== pointedCellIndex,
  );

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
    // なぞりの続きは、手順を終えて切ったなぞりの残りのことがあるので、新しい操作とみなさない。
    const continuesTrace =
      action.type === "extendTrace" || action.type === "endTrace";
    // 余韻の間の操作を次の手順に当てると、次の一言を読む前に応えてしまうので、次の一言へ替えるだけにする。
    if (lingering && !continuesTrace) {
      setLingerEndedProgress(progress);
      return;
    }
    const next = performTutorialAction(numberSnakeTutorial, previous, action);
    const tracedNothing =
      action.type === "endTrace" &&
      hasNumberSnakeTutorialEmptyTrace(previous.boardState);
    if (tracedNothing || (next === previous && !continuesTrace)) {
      setRecall((current) => ({
        id: (current?.id ?? 0) + 1,
        progress: next,
        operation:
          action.type === "press" || action.type === "select"
            ? "press"
            : "trace",
      }));
    }
    if (next === previous) {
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
      ...traceCellIndices.slice(0, 1),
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
          {/* マスの角を通る、ほかの数字の線を抜かない。 */}
          <TutorialSpotlight
            active={spotlitCellIndices.includes(cellIndex)}
            className="inset-0 rounded-[26%]"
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
          {cellIndex === traceCellIndices[0] && (
            <span data-cell-cue="route" className="absolute inset-0">
              <TutorialCue
                kind="pointer"
                placement="center"
                outlined={false}
                route={traceRoute}
                recallId={recallId}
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

  // なぞる指が通り過ぎるだけの間は、離れた数字を言葉で知らせない。
  const violationSettled = session.trace === null;

  function getStepMessage(): TutorialMessage | null {
    if (lingering) {
      return shownStep?.message ?? null;
    }
    if (!playing || step === null || (progress.violated && violationSettled)) {
      return null;
    }
    return recalled
      ? getNumberSnakeTutorialRedirection(step, boardState, recalled.operation)
      : getNumberSnakeTutorialStepMessage(step, boardState);
  }

  const message =
    hint?.message ??
    stepMistake?.message ??
    getStepMessage() ??
    getTutorialMessage(numberSnakeTutorial, progress, {
      entry: finish.entry,
      violationSettled,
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

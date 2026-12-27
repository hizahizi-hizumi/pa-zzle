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
import { NUMBER_SNAKE_DISPLAY_NAME } from "@/games/number-snake/display-name";
import {
  findNumberSnakeOperation,
  type NumberSnakeOperation,
} from "@/games/number-snake/play/use-number-snake-play";
import {
  getNumberSnakeCellPosition,
  type NumberSnakeNumbers,
} from "@/games/number-snake/puzzle/board";
import {
  changesNumberSnakeTutorialNumbers,
  describeNumberSnakeTutorialFixFirst,
  findNumberSnakeTutorialHint,
  findNumberSnakeTutorialMistake,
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
  type NumberSnakeTutorialRefusal,
  type NumberSnakeTutorialRuleId,
  numberSnakeTutorial,
} from "@/games/number-snake/tutorial/tutorial";
import { NumberSnakeClearAnimation } from "@/games/number-snake/ui/board/clear/NumberSnakeClearAnimation";
import { NumberSnakeBoard } from "@/games/number-snake/ui/board/NumberSnakeBoard";
import { NumberSnakeGround } from "@/games/number-snake/ui/NumberSnakeGround";
import { NumberSnakeHowToPlayDialog } from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog";
import { NumberSnakeNumberPad } from "@/games/number-snake/ui/NumberSnakeNumberPad";
import { numberSnakeGroundDesign } from "@/games/number-snake/ui/number-snake-ground-design";
import { numberSnakePictogram } from "@/games/number-snake/ui/number-snake-pictogram";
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

import { cn } from "@/lib/utils";

type NumberSnakeTutorialProgress = TutorialProgress<
  NumberSnakeTutorialRuleId,
  NumberSnakeTutorialBoardState
>;

type NumberSnakeTutorialRecall = {
  /** 続けて押されても応え直すよう、押されるたびに増やす。 */
  id: number;
  progress: NumberSnakeTutorialProgress;
  refusal: NumberSnakeTutorialRefusal;
};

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
  const [recall, setRecall] = useState<NumberSnakeTutorialRecall | null>(null);
  const [idleProgress, setIdleProgress] =
    useState<NumberSnakeTutorialProgress | null>(null);
  // 数字を選んでも盤面は変わらないので、選んだ後もヒントを続ける。
  const [hintRequestedNumbers, setHintRequestedNumbers] =
    useState<NumberSnakeNumbers | null>(null);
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

  const mistake =
    playing && !progress.violated
      ? findNumberSnakeTutorialMistake(situation, boardState)
      : null;
  const searching =
    playing &&
    !lingering &&
    step !== null &&
    step.mark?.type !== "answer" &&
    !progress.violated &&
    mistake === null &&
    session.trace === null;
  const idle = searching && idleProgress === progress;
  const hintRequestable =
    playing &&
    step === null &&
    !lingering &&
    !progress.violated &&
    mistake === null;
  const hint =
    hintRequestable && hintRequestedNumbers === session.puzzleState
      ? findNumberSnakeTutorialHint(boardState)
      : null;
  // なぞる指の下に、外す印を出さない。
  const violationFixCellIndex =
    playing && progress.violated && session.trace === null
      ? findNumberSnakeTutorialViolationFixCellIndex(boardState)
      : null;
  const fixCellIndex = violationFixCellIndex ?? mistake?.cellIndex ?? null;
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
  const pointedCellIndex =
    fixCellIndex ??
    (hint?.type === "place" ? hint.cellIndex : null) ??
    stepCellIndex;
  const outlinedCellIndices = (stepMark?.cellIndices ?? []).filter(
    (cellIndex) => cellIndex !== pointedCellIndex,
  );

  function listSpotlitCellIndices(): readonly number[] {
    if (mistake) {
      return mistake.reasonCellIndices;
    }
    if (hint) {
      return hint.type === "select" || hint.reasonCellIndices.length === 0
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

  function refuse(
    refusedProgress: NumberSnakeTutorialProgress,
    findRefusal: (
      previous: NumberSnakeTutorialRecall | null,
    ) => NumberSnakeTutorialRefusal,
  ): void {
    setRecall((current) => ({
      id: (current?.id ?? 0) + 1,
      progress: refusedProgress,
      refusal: findRefusal(current),
    }));
  }

  function perform(action: NumberSnakeTutorialAction): void {
    const previous = progressRef.current;
    if (previous.phase !== "playing") {
      return;
    }
    // なぞりの続きは、手順を終えて切ったなぞりの残りのことがあるので、新しい操作とみなさない。
    const continuesTrace =
      action.type === "extendTrace" || action.type === "endTrace";
    // 余韻の間の操作を次の手順に当てると、次の一言を読む前に応えてしまうので、次の一言へ替えるだけにする。手を離した後は、伝えるルールが無いので当てる。
    if (lingering && step !== null && !continuesTrace) {
      setLingerEndedProgress(progress);
      return;
    }
    const next = performTutorialAction(numberSnakeTutorial, previous, action);
    const tracedNothing =
      action.type === "endTrace" &&
      hasNumberSnakeTutorialEmptyTrace(previous.boardState);
    const refusesTracedNumber =
      next === previous &&
      (action.type === "beginTrace" ||
        (action.type === "extendTrace" &&
          changesNumberSnakeTutorialNumbers(previous.boardState, action)));
    if (refusesTracedNumber) {
      refuse(previous, () => "other-trace");
    } else if (next === previous && !continuesTrace) {
      refuse(previous, () => "press");
    } else if (tracedNothing) {
      // 手順に無い数字を断った後に離した指では、断ったわけを替えない。
      refuse(next, (current) =>
        current?.progress === previous ? current.refusal : "empty-trace",
      );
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
    setHintRequestedNumbers(null);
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
              <TutorialCue kind="mark" recallId={recallId} ground="light" />
              {/* 曲がり角では数字が右下へも寄るので、数字のあるマスでは、読める所まで指を離す。 */}
              <span
                className={cn(
                  "absolute inset-0",
                  session.puzzleState[cellIndex] !== null && "translate-[14%]",
                )}
              >
                <TutorialCue
                  kind="pointer"
                  placement="center"
                  outlined={false}
                  recallId={recallId}
                  ground="light"
                />
              </span>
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
      ? getNumberSnakeTutorialRedirection(step, boardState, recalled.refusal)
      : getNumberSnakeTutorialStepMessage(step, boardState);
  }

  const shownMessage =
    mistake?.message ??
    hint?.message ??
    getStepMessage() ??
    getTutorialMessage(numberSnakeTutorial, progress, {
      entry: finish.entry,
      violationSettled,
    });
  const message =
    step !== null && recalled && fixCellIndex !== null
      ? describeNumberSnakeTutorialFixFirst(
          boardState,
          fixCellIndex,
          shownMessage.headline,
        )
      : shownMessage;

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
                  blockingNumber={session.trace?.blockedByNumber}
                  interactionDisabled={!solving}
                  cellOverlays={
                    showsGoal || !solving ? undefined : renderCellOverlays()
                  }
                  spotlitCellIndices={solving ? spotlitCellIndices : undefined}
                  onPressCell={(cellIndex, source) =>
                    perform({ type: "press", cellIndex, source })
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
        {/* 両端の余白の分だけ盤面より広げ、最初の数字を盤面の左の端にそろえる。 */}
        <div className="w-[min(100cqw,100cqh-3rem,30rem)]">
          <NumberSnakeNumberPad
            board={session.problem.board}
            numbers={padSession.puzzleState}
            selectedNumber={padSession.selectedNumber}
            interactionDisabled={!solving}
            numberOverlays={
              hint?.type === "select"
                ? new Map([
                    [
                      hint.number,
                      <TutorialCue
                        key={hint.number}
                        kind="pointer"
                        placement="center"
                        recallId={recallId}
                        ground="light"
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
      pictogram={numberSnakePictogram}
      background={<NumberSnakeGround />}
      groundDesign={numberSnakeGroundDesign}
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
          ? () => setHintRequestedNumbers(session.puzzleState)
          : null
      }
      onClose={handleClose}
    />
  );
}

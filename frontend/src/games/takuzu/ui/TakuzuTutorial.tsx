import { useCallback, useEffect, useRef, useState } from "react";
import {
  type TutorialFinish,
  TutorialOverlay,
  type TutorialPlayStart,
  type TutorialStageBoardIntro,
} from "@/components/TutorialOverlay";
import type { GameProgress } from "@/games/play";
import { TAKUZU_DISPLAY_NAME } from "@/games/takuzu/display-name";
import type { TakuzuOperation } from "@/games/takuzu/play/use-takuzu-play";
import {
  getTakuzuLineCellIndices,
  type TakuzuCell,
  type TakuzuLine,
  type TakuzuTile,
} from "@/games/takuzu/puzzle/board";
import type { TakuzuCycleDirection } from "@/games/takuzu/puzzle/transitions";
import type { TakuzuCellView } from "@/games/takuzu/session/session";
import {
  describeTakuzuTutorialMidwayViolation,
  describeTakuzuTutorialRule,
  describeTakuzuTutorialStep,
  findTakuzuTutorialHint,
  findTakuzuTutorialViolationFixCellIndex,
  getTakuzuTutorialCellViews,
  getTakuzuTutorialLineViolations,
  getTakuzuTutorialProgressRatio,
  getTakuzuTutorialStepCellIndices,
  getTakuzuTutorialStepReasonCellIndices,
  TAKUZU_TUTORIAL_PROGRESS_STEP_COUNT,
  type TakuzuTutorialAction,
  type TakuzuTutorialBoardState,
  type TakuzuTutorialRuleId,
  takuzuTutorial,
} from "@/games/takuzu/tutorial/tutorial";
import type { TakuzuCellCue } from "@/games/takuzu/ui/board/cell-cue";
import { TakuzuClearAnimation } from "@/games/takuzu/ui/board/clear/TakuzuClearAnimation";
import { TakuzuBoard } from "@/games/takuzu/ui/board/TakuzuBoard";
import { getFittedTerminalBoardStyle } from "@/games/takuzu/ui/board/terminal-geometry";
import { TakuzuGround } from "@/games/takuzu/ui/TakuzuGround";
import { TakuzuHowToPlayDialog } from "@/games/takuzu/ui/TakuzuHowToPlayDialog";
import { TakuzuTutorialRewind } from "@/games/takuzu/ui/TakuzuTutorial/TakuzuTutorialRewind";
import { takuzuGroundDesign } from "@/games/takuzu/ui/takuzu-ground-design";
import { takuzuPictogram } from "@/games/takuzu/ui/takuzu-pictogram";
import { useTakuzuSoundEffects } from "@/games/takuzu/ui/use-takuzu-sound-effects";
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

type TakuzuTutorialProps = {
  open: boolean;
  playStart?: TutorialPlayStart;
  initialProgress?: TakuzuTutorialProgress;
  onClose: () => void;
};

type TakuzuTutorialProgress = TutorialProgress<
  TakuzuTutorialRuleId,
  TakuzuTutorialBoardState
>;

/** 盤面の外に出る列の違反の印が、上の進み具合や下の題名に付かないよう、盤面の上と下に空ける長さ。 */
const BOARD_BLOCK_MARGIN = "0.175rem";

const VIOLATION_REACTION_DELAY_MS = 500;

const TOWARD_STEP_VIOLATION_REVEAL_DELAY_MS = 1000;

const NEXT_STEP_CUE_DELAY_MS = 900;

const IDLE_HINT_DELAY_MS = 4000;

const goalBoardState = takuzuTutorial.goal();

type TakuzuTutorialRecall = {
  id: number;
  progress: TakuzuTutorialProgress;
};

const soundProgressByPhase = {
  intro: "playing",
  playing: "playing",
  solved: "clearing",
  completed: "result",
} as const satisfies Record<TutorialPhase, GameProgress>;

function canRequestHint(progress: TakuzuTutorialProgress): boolean {
  const { lastMove } = progress.boardState;
  return (
    progress.phase === "playing" && !progress.violated && !lastMove?.violated
  );
}

function getCellCues(
  state: TakuzuTutorialBoardState,
  hintCellIndices: readonly number[],
  recallId: number | null,
  pointed: boolean,
): TakuzuCellCue[] {
  return [
    ...getMoveCues(state),
    ...hintCellIndices.map(
      (cellIndex, order): TakuzuCellCue => ({
        cellIndex,
        kind: recallId === null ? "hint" : "recall",
        id: recallId ?? 0,
        pointed: pointed && order === 0,
      }),
    ),
  ];
}

function getMoveCues({
  lastMove,
  moveCount,
}: TakuzuTutorialBoardState): TakuzuCellCue[] {
  if (!lastMove || lastMove.violated) {
    return [];
  }
  return lastMove.fitsStep
    ? [{ cellIndex: lastMove.cellIndex, kind: "fitted", id: moveCount }]
    : [];
}

function listViolatingCellIndices(
  size: number,
  cellViews: readonly TakuzuCellView[],
  lineViolations: readonly TakuzuLine[],
): number[] {
  return [
    ...cellViews.flatMap((view, cellIndex) =>
      view.inViolatingRun ? [cellIndex] : [],
    ),
    ...lineViolations.flatMap((line) => getTakuzuLineCellIndices(size, line)),
  ];
}

export function TakuzuTutorial({
  open,
  playStart,
  initialProgress,
  onClose,
}: TakuzuTutorialProps) {
  const [progress, setProgress] = useState<TakuzuTutorialProgress>(
    () => initialProgress ?? startTutorial(takuzuTutorial),
  );
  const [idleProgress, setIdleProgress] =
    useState<TakuzuTutorialProgress | null>(null);
  const [settledViolationProgress, setSettledViolationProgress] =
    useState<TakuzuTutorialProgress | null>(null);
  const [settledTowardStepProgress, setSettledTowardStepProgress] =
    useState<TakuzuTutorialProgress | null>(null);
  const [hintRequestedProgress, setHintRequestedProgress] =
    useState<TakuzuTutorialProgress | null>(null);
  const [recall, setRecall] = useState<TakuzuTutorialRecall | null>(null);
  const [lingerEndedProgress, setLingerEndedProgress] =
    useState<TakuzuTutorialProgress | null>(null);
  const [finishedStep, setFinishedStep] = useState<{
    progress: TakuzuTutorialProgress;
    previous: TakuzuTutorialProgress;
  } | null>(null);
  const [operation, setOperation] = useState<TakuzuOperation | null>(null);
  // 開き直しても同じ知らせとみなされないよう、もう一度始めても数え直さない。
  const operationIdRef = useRef(0);
  const reactionTimerRef = useRef<number | null>(null);
  const situation = getTutorialSituation(takuzuTutorial, progress);
  const guiding = situation.step !== null;
  const { boardState } = progress;
  const towardStepSettled = settledTowardStepProgress === progress;
  const cellViews = getTakuzuTutorialCellViews(
    situation,
    boardState,
    towardStepSettled,
  );
  const violationSettled = settledViolationProgress === progress;
  const recallId = recall?.progress === progress ? recall.id : null;
  const lineViolations = getTakuzuTutorialLineViolations(
    situation,
    boardState,
    towardStepSettled,
  );

  const finishedSituation =
    progress.phase === "playing" && finishedStep?.progress === progress
      ? getTutorialSituation(takuzuTutorial, finishedStep.previous)
      : null;
  const lingeringStep =
    finishedSituation?.step?.lesson && lingerEndedProgress !== progress
      ? finishedSituation.step
      : null;
  const choosingStepCells =
    guiding && (situation.step?.cellIndices.length ?? 0) > 1;
  const idleHintDelayMs =
    lingeringStep === null && choosingStepCells && progress.phase === "playing"
      ? IDLE_HINT_DELAY_MS
      : null;
  const idle = idleHintDelayMs !== null && idleProgress === progress;
  const hintRequestable =
    !guiding && lingeringStep === null && canRequestHint(progress);
  const idleHint =
    hintRequestable && hintRequestedProgress === progress
      ? findTakuzuTutorialHint(situation, boardState)
      : null;
  const stepCueShown =
    progress.phase === "playing" && guiding && lingeringStep === null;
  const violationFixCellIndex =
    !guiding && violationSettled
      ? findTakuzuTutorialViolationFixCellIndex(situation, boardState)
      : null;
  const hintCellIndices = stepCueShown
    ? getTakuzuTutorialStepCellIndices(situation, boardState)
    : idleHint
      ? [idleHint.cellIndex]
      : violationFixCellIndex !== null
        ? [violationFixCellIndex]
        : [];
  const pointed = stepCueShown && (!choosingStepCells || idle);

  useTakuzuSoundEffects(
    operation,
    soundProgressByPhase[progress.phase],
    boardState.board.size,
  );

  useEffect(() => {
    if (!open || lingeringStep === null) {
      return;
    }
    const timer = window.setTimeout(
      () => setLingerEndedProgress(progress),
      NEXT_STEP_CUE_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [open, progress, lingeringStep]);

  useEffect(() => {
    if (!open || idleHintDelayMs === null) {
      return;
    }
    const timer = window.setTimeout(
      () => setIdleProgress(progress),
      idleHintDelayMs,
    );
    return () => window.clearTimeout(timer);
  }, [open, progress, idleHintDelayMs]);

  useEffect(() => {
    return () => {
      if (reactionTimerRef.current !== null) {
        window.clearTimeout(reactionTimerRef.current);
      }
    };
  }, []);

  function cancelPendingReaction(): void {
    if (reactionTimerRef.current !== null) {
      window.clearTimeout(reactionTimerRef.current);
      reactionTimerRef.current = null;
    }
  }

  function scheduleReaction(
    next: TakuzuTutorialProgress,
    delayMs: number,
    settle: (progress: TakuzuTutorialProgress) => void,
  ): void {
    reactionTimerRef.current = window.setTimeout(() => {
      reactionTimerRef.current = null;
      settle(next);
    }, delayMs);
  }

  const handleClearAnimationComplete = useCallback(() => {
    setProgress(completeTutorial);
  }, []);

  function handleIntroEnd(): void {
    setProgress(finishTutorialIntro);
  }

  function notifyOperation(
    notice:
      | { type: "placed"; tile: TakuzuTile }
      | { type: "emptied" }
      | { type: "invalid"; cellIndex: number },
  ): void {
    operationIdRef.current += 1;
    setOperation({ ...notice, id: operationIdRef.current });
  }

  function recallHint(): void {
    setRecall((current) => ({ id: (current?.id ?? 0) + 1, progress }));
  }

  function perform(action: TakuzuTutorialAction): void {
    if (progress.phase !== "playing") {
      return;
    }
    if (cellViews[action.cellIndex]?.given) {
      notifyOperation({ type: "invalid", cellIndex: action.cellIndex });
      if (guiding) {
        recallHint();
      }
      return;
    }
    const next = performTutorialAction(takuzuTutorial, progress, action);
    if (next === progress) {
      if (guiding) {
        recallHint();
      }
      return;
    }
    const placed = next.boardState.board.cells[action.cellIndex] ?? null;
    notifyOperation(
      placed === null ? { type: "emptied" } : { type: "placed", tile: placed },
    );
    if (next.stepIndex !== progress.stepIndex) {
      setFinishedStep({ progress: next, previous: progress });
    }
    setProgress(next);
    cancelPendingReaction();
    if (next.violated) {
      scheduleReaction(
        next,
        VIOLATION_REACTION_DELAY_MS,
        setSettledViolationProgress,
      );
    } else if (next.boardState.lastMove?.towardStep) {
      scheduleReaction(
        next,
        TOWARD_STEP_VIOLATION_REVEAL_DELAY_MS,
        setSettledTowardStepProgress,
      );
    }
  }

  function handleCycleCell(
    cellIndex: number,
    direction: TakuzuCycleDirection,
  ): void {
    perform({ type: "cycle", cellIndex, direction });
  }

  function handlePlaceCell(cellIndex: number, cell: TakuzuCell): void {
    perform({ type: "place", cellIndex, cell });
  }

  function restart(): void {
    cancelPendingReaction();
    setIdleProgress(null);
    setHintRequestedProgress(null);
    setSettledViolationProgress(null);
    setSettledTowardStepProgress(null);
    setRecall(null);
    setLingerEndedProgress(null);
    setFinishedStep(null);
    setOperation(null);
    setProgress(startTutorial(takuzuTutorial));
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

  const spotlitCellIndices = getSpotlitCellIndices();

  function getSpotlitCellIndices(): number[] | null {
    if (progress.phase !== "playing") {
      return null;
    }
    const shownStepSituation = lingeringStep ? finishedSituation : situation;
    const shownStep = lingeringStep ?? situation.step;
    const reasonCellIndices =
      shownStep && shownStepSituation
        ? getTakuzuTutorialStepReasonCellIndices(shownStepSituation, boardState)
        : (idleHint?.reasonCellIndices ?? []);
    const focusedCellIndices =
      reasonCellIndices.length === 0
        ? []
        : [
            ...(shownStep?.cellIndices ??
              (idleHint ? [idleHint.cellIndex] : [])),
            ...reasonCellIndices,
          ];
    const violatingCellIndices =
      guiding || violationSettled
        ? listViolatingCellIndices(
            boardState.board.size,
            cellViews,
            lineViolations,
          )
        : [];
    const cellIndices = [
      ...new Set([...focusedCellIndices, ...violatingCellIndices]),
    ];
    return cellIndices.length === 0 ? null : cellIndices;
  }

  function renderBoard({
    scene,
    playing,
    onSceneEnd,
  }: TutorialStageBoardIntro) {
    const goalShown = scene === "goal" || (scene === "start" && playing);
    const shownBoardState = goalShown ? goalBoardState : boardState;
    return (
      <div
        style={{
          ...getFittedTerminalBoardStyle(shownBoardState.board.size, {
            maxWidth: "28.5rem",
            blockSpace: `2 * ${BOARD_BLOCK_MARGIN}`,
          }),
          marginBlock: BOARD_BLOCK_MARGIN,
        }}
      >
        <TakuzuClearAnimation
          active={progress.phase === "solved" || (scene === "goal" && playing)}
          cleared={
            progress.phase === "solved" || progress.phase === "completed"
          }
          size={shownBoardState.board.size}
          onComplete={
            scene === "goal" ? onSceneEnd : handleClearAnimationComplete
          }
        >
          <TakuzuTutorialRewind
            active={scene === "start" && playing}
            onComplete={onSceneEnd}
          >
            <TakuzuBoard
              size={shownBoardState.board.size}
              cells={
                goalShown
                  ? getTakuzuTutorialCellViews(situation, shownBoardState)
                  : cellViews
              }
              lineViolations={goalShown ? [] : lineViolations}
              operation={operation}
              interactionDisabled={progress.phase !== "playing"}
              spotlitCellIndices={scene === null ? spotlitCellIndices : null}
              cues={
                progress.phase === "playing" && scene === null
                  ? getCellCues(boardState, hintCellIndices, recallId, pointed)
                  : []
              }
              onCycleCell={handleCycleCell}
              onPlaceCell={handlePlaceCell}
            />
          </TakuzuTutorialRewind>
        </TakuzuClearAnimation>
      </div>
    );
  }

  const shownProgress =
    lingeringStep && finishedStep ? finishedStep.previous : progress;
  const shownSituation = getTutorialSituation(takuzuTutorial, shownProgress);

  const finish: TutorialFinish = playStart
    ? {
        entry: "home",
        difficulty: playStart.difficulty,
        onStartPlay: handleStartPlay,
      }
    : { entry: "play", onReturnToPlay: handleClose };

  const baseMessage = getTutorialMessage(takuzuTutorial, shownProgress, {
    entry: finish.entry,
    violationSettled: shownProgress === progress && violationSettled,
  });
  const shownStep = shownSituation.step;
  const midwayViolationMessage =
    guiding && towardStepSettled
      ? describeTakuzuTutorialMidwayViolation(situation, boardState)
      : null;
  const hintMessage =
    idleHint?.ruleId && baseMessage === takuzuTutorial.freePlay
      ? describeTakuzuTutorialRule(idleHint.ruleId)
      : null;
  const message =
    midwayViolationMessage ??
    (shownStep !== null && baseMessage === shownStep.message
      ? describeTakuzuTutorialStep(shownStep, shownProgress.boardState)
      : (hintMessage ?? baseMessage));

  return (
    <TutorialOverlay
      presentation="stage"
      open={open}
      title={TAKUZU_DISPLAY_NAME}
      pictogram={takuzuPictogram}
      background={<TakuzuGround />}
      groundDesign={takuzuGroundDesign}
      intro={takuzuTutorial.intro}
      recap={takuzuTutorial.rules.map((rule) => rule.label)}
      message={message}
      phase={progress.phase}
      spotlighting={spotlitCellIndices !== null}
      progress={
        progress.phase === "playing" || progress.phase === "intro"
          ? getTakuzuTutorialProgressRatio(boardState)
          : 1
      }
      progressStepCount={TAKUZU_TUTORIAL_PROGRESS_STEP_COUNT}
      finish={finish}
      renderBoard={renderBoard}
      onIntroEnd={handleIntroEnd}
      onRestart={handleRestart}
      renderHowToPlayDialog={(control) => (
        <TakuzuHowToPlayDialog {...control} />
      )}
      onRequestHint={
        hintRequestable && idleHint === null
          ? () => setHintRequestedProgress(progress)
          : null
      }
      onClose={handleClose}
    />
  );
}

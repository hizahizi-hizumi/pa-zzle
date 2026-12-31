import { useCallback, useEffect, useRef, useState } from "react";
import { BoardClearAnimation } from "@/components/BoardClearAnimation";
import { TutorialCrossFadeIntroScene } from "@/components/TutorialCrossFadeIntroScene";
import {
  type TutorialFinish,
  TutorialOverlay,
  type TutorialPlayStart,
  type TutorialStageBoardIntro,
} from "@/components/TutorialOverlay";
import type { MagicSquareOperation } from "@/games/magic-square/play/use-magic-square-play";
import type { MagicSquareLine } from "@/games/magic-square/puzzle/board";
import { listMagicSquareValueStates } from "@/games/magic-square/puzzle/rules";
import type { MagicSquareState } from "@/games/magic-square/puzzle/state";
import {
  describeMagicSquareTutorialSelection,
  findMagicSquareTutorialDecidingLine,
  findMagicSquareTutorialHint,
  findMagicSquareTutorialWrongCellIndex,
  getMagicSquareTutorialEntryRefusal,
  getMagicSquareTutorialProgressRatio,
  listMagicSquareTutorialLineEvaluations,
  MAGIC_SQUARE_TUTORIAL_PROGRESS_STEP_COUNT,
  MAGIC_SQUARE_TUTORIAL_RECAP,
  type MagicSquareTutorialAction,
  type MagicSquareTutorialBoardState,
  type MagicSquareTutorialHint,
  type MagicSquareTutorialRuleId,
  magicSquareTutorial,
  magicSquareTutorialPuzzle,
  magicSquareTutorialUndecidedEntryMessage,
} from "@/games/magic-square/tutorial/tutorial";
import { animateMagicSquareClear } from "@/games/magic-square/ui/board/clear-animation";
import {
  MagicSquareBoard,
  type MagicSquareCellAcknowledgement,
  type MagicSquareCellCue,
} from "@/games/magic-square/ui/board/MagicSquareBoard";
import { MagicSquareHowToPlayDialog } from "@/games/magic-square/ui/MagicSquareHowToPlayDialog";
import {
  MagicSquareNumberPad,
  type MagicSquareValueCue,
} from "@/games/magic-square/ui/MagicSquareNumberPad";
import { magicSquareGameIdentity } from "@/games/magic-square/ui/magic-square-game-identity";
import { findMagicSquareCellRejection } from "@/games/magic-square/ui/magic-square-rejection";
import { useMagicSquareSoundEffects } from "@/games/magic-square/ui/use-magic-square-sound-effects";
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

type MagicSquareTutorialProps = {
  open: boolean;
  playStart?: TutorialPlayStart;
  initialProgress?: MagicSquareTutorialProgress;
  onClose: () => void;
};

type MagicSquareTutorialProgress = TutorialProgress<
  MagicSquareTutorialRuleId,
  MagicSquareTutorialBoardState
>;

const { givens } = magicSquareTutorialPuzzle;
const goalBoardState = magicSquareTutorial.goal();

const NEXT_STEP_CUE_DELAY_MS = 900;

const gameProgressByPhase = {
  intro: "playing",
  playing: "playing",
  solved: "clearing",
  completed: "result",
} as const satisfies Record<TutorialPhase, GameProgress>;

function holdsFinishedStep(progress: MagicSquareTutorialProgress): boolean {
  const { lastMove } = progress.boardState;
  return (
    progress.phase === "playing" &&
    lastMove !== null &&
    lastMove.fitsStep &&
    lastMove.decidingLine !== null
  );
}

function getHintLines(
  hint: MagicSquareTutorialHint | null,
): readonly MagicSquareLine[] {
  return hint?.kind === "line" ? [hint.line] : [];
}

export function MagicSquareTutorial({
  open,
  playStart,
  initialProgress,
  onClose,
}: MagicSquareTutorialProps) {
  const [progress, setProgress] = useState<MagicSquareTutorialProgress>(
    () => initialProgress ?? startTutorial(magicSquareTutorial),
  );
  const [recall, setRecall] = useState<{
    progress: MagicSquareTutorialProgress;
    id: number;
  } | null>(null);
  const [heldProgress, setHeldProgress] =
    useState<MagicSquareTutorialProgress | null>(null);
  const [hintRequestedBoard, setHintRequestedBoard] =
    useState<MagicSquareState | null>(null);
  const [undecidedProgress, setUndecidedProgress] =
    useState<MagicSquareTutorialProgress | null>(null);
  const [acknowledgement, setAcknowledgement] = useState<{
    progress: MagicSquareTutorialProgress;
    cue: MagicSquareCellAcknowledgement;
  } | null>(null);
  // `id` は、もう一度始めても本番の効果音が同じ知らせとみなさないよう、開いている間ずっと増やす。
  const [operation, setOperation] = useState<MagicSquareOperation | null>(null);
  const nextOperationIdRef = useRef(0);
  const situation = getTutorialSituation(magicSquareTutorial, progress);
  const { step } = situation;
  const { boardState } = progress;
  const playing = progress.phase === "playing";
  const cleared = progress.phase === "solved" || progress.phase === "completed";
  const recallId = recall?.progress === progress ? recall.id : null;
  const holding = holdsFinishedStep(progress) && heldProgress !== progress;
  const heldStep = holding
    ? (magicSquareTutorial.steps[progress.stepIndex - 1] ?? null)
    : null;
  const wrongCellIndex =
    playing && progress.violated
      ? findMagicSquareTutorialWrongCellIndex(situation, boardState)
      : null;
  const hintRequestable =
    playing && step === null && !holding && wrongCellIndex === null;
  const hint =
    hintRequestable && hintRequestedBoard === boardState.puzzleState
      ? findMagicSquareTutorialHint(situation, boardState)
      : null;
  const undecided = playing && undecidedProgress === progress;
  const rejection = findMagicSquareCellRejection(operation);
  const acknowledgementCue =
    playing && acknowledgement?.progress === progress
      ? acknowledgement.cue
      : null;
  const cellCue = getCellCue();
  const valueCue: MagicSquareValueCue | null =
    playing &&
    !holding &&
    step?.kind === "operation" &&
    boardState.selectedCellIndex === step.cellIndex
      ? { value: step.value, recallId }
      : null;
  const spotlightLines = playing ? getSpotlightLines() : [];

  useMagicSquareSoundEffects(operation, gameProgressByPhase[progress.phase]);

  useEffect(() => {
    if (!open || !holdsFinishedStep(progress)) {
      return;
    }
    const timer = window.setTimeout(
      () => setHeldProgress(progress),
      NEXT_STEP_CUE_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [open, progress]);

  function getCellCue(): MagicSquareCellCue | null {
    if (!playing || holding) {
      return null;
    }
    const { selectedCellIndex } = boardState;
    if (wrongCellIndex !== null) {
      return selectedCellIndex === wrongCellIndex && recallId === null
        ? null
        : { cellIndex: wrongCellIndex, recallId, pointer: false };
    }
    if (hint !== null) {
      return selectedCellIndex === hint.cellIndex
        ? null
        : { cellIndex: hint.cellIndex, recallId: null, pointer: false };
    }
    if (step === null || step.kind === "search") {
      return null;
    }
    const stepCellSelected = selectedCellIndex === step.cellIndex;
    if (stepCellSelected && (step.kind === "operation" || recallId === null)) {
      return null;
    }
    return {
      cellIndex: step.cellIndex,
      recallId,
      pointer: step.kind === "operation",
    };
  }

  function getSpotlightLines(): readonly MagicSquareLine[] {
    const { lastMove, selectedCellIndex } = boardState;
    if (holding) {
      return lastMove?.decidingLine ? [lastMove.decidingLine] : [];
    }
    if (step === null) {
      return getHintLines(hint);
    }
    if (step.kind === "line") {
      return [step.line];
    }
    if (step.kind === "search" && selectedCellIndex !== null) {
      const line = findMagicSquareTutorialDecidingLine(
        boardState.puzzleState,
        situation.earnedRuleIds,
        selectedCellIndex,
      );
      return line ? [line] : [];
    }
    return [];
  }

  const handleClearAnimationComplete = useCallback(() => {
    setProgress(completeTutorial);
  }, []);

  function recallCue(): void {
    setRecall((current) => ({
      progress,
      id: current?.progress === progress ? current.id + 1 : 0,
    }));
  }

  function respondToRefusedEntry(value: number): void {
    switch (getMagicSquareTutorialEntryRefusal(situation, boardState)) {
      case "recall":
        recallCue();
        return;
      case "undecided":
        setUndecidedProgress(progress);
        return;
      case "rejected":
        setOperation({
          id: nextOperationIdRef.current++,
          type: "rejected",
          cellIndex: boardState.selectedCellIndex,
          value,
        });
        return;
    }
  }

  function perform(action: MagicSquareTutorialAction): void {
    if (!playing) {
      return;
    }
    const next = performTutorialAction(magicSquareTutorial, progress, action);
    if (next === progress) {
      if (action.type === "enter") {
        respondToRefusedEntry(action.value);
      } else if (step !== null) {
        recallCue();
      }
      return;
    }
    setProgress(next);
    const { selectedCellIndex } = progress.boardState;
    if (action.type !== "enter" || selectedCellIndex === null) {
      return;
    }
    const operationId = nextOperationIdRef.current++;
    setOperation({
      id: operationId,
      type:
        next.boardState.puzzleState.cells[selectedCellIndex] === action.value
          ? "placed"
          : "removed",
      cellIndex: selectedCellIndex,
      value: action.value,
    });
    if (next.boardState.lastMove?.fitsStep) {
      setAcknowledgement({
        progress: next,
        cue: { cellIndex: selectedCellIndex, id: operationId },
      });
    }
  }

  function restart(): void {
    setRecall(null);
    setHeldProgress(null);
    setHintRequestedBoard(null);
    setUndecidedProgress(null);
    setAcknowledgement(null);
    setProgress(startTutorial(magicSquareTutorial));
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

  const finish: TutorialFinish = playStart
    ? {
        entry: "home",
        difficulty: playStart.difficulty,
        onStartPlay: handleStartPlay,
      }
    : { entry: "play", onReturnToPlay: handleClose };

  const message =
    heldStep?.message ??
    hint?.message ??
    (undecided ? magicSquareTutorialUndecidedEntryMessage : null) ??
    (progress.violated
      ? null
      : describeMagicSquareTutorialSelection(situation, boardState)) ??
    getTutorialMessage(magicSquareTutorial, progress, {
      entry: finish.entry,
      // 1回の操作で1つの数だけが変わり、途中で一瞬だけ違反になる手が無い。
      violationSettled: true,
    });

  function renderBoard({
    scene,
    playing: scenePlaying,
    onSceneEnd,
  }: TutorialStageBoardIntro) {
    const solving = playing && scene === null;
    const showsGoalOnly = scene === "goal";
    const { puzzleState, selectedCellIndex } = showsGoalOnly
      ? goalBoardState
      : boardState;
    return (
      // 進み具合の線と、盤面の上の「合計」がくっついて見えないよう、上に間を空ける。
      <div className="flex h-[100cqh] w-[100cqw] max-w-xl flex-col pt-2 pb-3">
        <BoardClearAnimation
          active={progress.phase === "solved"}
          cleared={cleared}
          onComplete={handleClearAnimationComplete}
          animate={animateMagicSquareClear}
        >
          <div className="min-h-0 flex-1">
            <TutorialCrossFadeIntroScene
              scene={scene}
              playing={scenePlaying}
              onSceneEnd={onSceneEnd}
            >
              {(showsGoal) => {
                const shown = showsGoal ? goalBoardState : boardState;
                return (
                  <MagicSquareBoard
                    givens={givens}
                    board={shown.puzzleState}
                    lineEvaluations={listMagicSquareTutorialLineEvaluations(
                      situation,
                      shown,
                    )}
                    selectedCellIndex={shown.selectedCellIndex}
                    interactionDisabled={!solving}
                    cue={showsGoal || scene !== null ? null : cellCue}
                    acknowledgement={
                      showsGoal || scene !== null ? null : acknowledgementCue
                    }
                    rejection={showsGoal ? null : rejection}
                    fadesMatchedSums={!showsGoal && (playing || cleared)}
                    spotlightLines={
                      showsGoal || scene !== null ? [] : spotlightLines
                    }
                    onSelectCell={(cellIndex) =>
                      perform({ type: "select", cellIndex })
                    }
                  />
                );
              }}
            </TutorialCrossFadeIntroScene>
          </div>
          <div
            data-clear="vanish"
            inert={cleared}
            className="group-data-cleared/clear:opacity-0"
          >
            <MagicSquareNumberPad
              size={givens.size}
              valueStates={listMagicSquareValueStates(
                givens,
                puzzleState,
                selectedCellIndex,
              )}
              canEnterValue={(solving || cleared) && selectedCellIndex !== null}
              cue={scene === null ? valueCue : null}
              onEnterValue={(value) => perform({ type: "enter", value })}
            />
          </div>
        </BoardClearAnimation>
      </div>
    );
  }

  return (
    <TutorialOverlay
      open={open}
      game={magicSquareGameIdentity}
      intro={magicSquareTutorial.intro}
      recap={MAGIC_SQUARE_TUTORIAL_RECAP}
      message={message}
      phase={progress.phase}
      spotlighting={spotlightLines.length > 0}
      progress={
        progress.phase === "solved" || progress.phase === "completed"
          ? 1
          : getMagicSquareTutorialProgressRatio(boardState)
      }
      progressStepCount={MAGIC_SQUARE_TUTORIAL_PROGRESS_STEP_COUNT}
      finish={finish}
      renderBoard={renderBoard}
      onSkipClear={handleClearAnimationComplete}
      onIntroEnd={() => setProgress(finishTutorialIntro)}
      onRestart={handleRestart}
      renderHowToPlayDialog={(control) => (
        <MagicSquareHowToPlayDialog {...control} />
      )}
      onRequestHint={
        hintRequestable && hint === null
          ? () => setHintRequestedBoard(boardState.puzzleState)
          : null
      }
      onClose={handleClose}
    />
  );
}

import { useCallback, useEffect, useRef, useState } from "react";
import { BoardClearAnimation } from "@/components/BoardClearAnimation";
import {
  type TutorialFinish,
  TutorialOverlay,
  type TutorialPlayStart,
  type TutorialStageBoardIntro,
} from "@/components/TutorialOverlay";
import {
  createNanpureDigitOperation,
  type NanpureOperation,
} from "@/games/nanpure/play/use-nanpure-play";
import type { NanpureDigit } from "@/games/nanpure/puzzle/board";
import type { NanpureNotes } from "@/games/nanpure/session/session";
import {
  describeNanpureTutorialMistake,
  describeNanpureTutorialStep,
  findNanpureTutorialHint,
  findNanpureTutorialWrongCellIndex,
  getNanpureTutorialCompletedDigits,
  getNanpureTutorialConflictCellIndices,
  getNanpureTutorialCuedDigit,
  getNanpureTutorialMistakeCellIndices,
  getNanpureTutorialProgressRatio,
  getNanpureTutorialStepCellIndex,
  getNanpureTutorialStepFocus,
  getNanpureTutorialUnitCellIndices,
  isNanpureTutorialCellSelectable,
  NANPURE_TUTORIAL_GIVENS,
  NANPURE_TUTORIAL_PROGRESS_STEP_COUNT,
  type NanpureTutorialBoardState,
  type NanpureTutorialFocus,
  type NanpureTutorialHint,
  type NanpureTutorialRuleId,
  nanpureTutorial,
} from "@/games/nanpure/tutorial/tutorial";
import type { NanpureBoardSpotlight } from "@/games/nanpure/ui/board/board-spotlight";
import type { NanpureCellCue } from "@/games/nanpure/ui/board/cell-cue";
import {
  animateNanpureClear,
  clearedAwayClassName,
  clearedAwayProps,
} from "@/games/nanpure/ui/board/clear-animation";
import { NanpureBoard } from "@/games/nanpure/ui/board/NanpureBoard";
import { NanpureHowToPlayDialog } from "@/games/nanpure/ui/NanpureHowToPlayDialog";
import { NanpureTutorialRewind } from "@/games/nanpure/ui/NanpureTutorial/NanpureTutorialRewind";
import { nanpureGameIdentity } from "@/games/nanpure/ui/nanpure-game-identity";
import { NanpureDigitPad } from "@/games/nanpure/ui/play/NanpureDigitPad";
import { listNanpurePickedDigits } from "@/games/nanpure/ui/play/picked-digits";
import { useNanpureSoundEffects } from "@/games/nanpure/ui/use-nanpure-sound-effects";
import type { GameProgress } from "@/games/play";
import {
  completeTutorial,
  finishTutorialIntro,
  getTutorialMessage,
  getTutorialSituation,
  performTutorialAction,
  startTutorial,
  type TutorialMessage,
  type TutorialPhase,
  type TutorialProgress,
} from "@/games/tutorial";

type NanpureTutorialProps = {
  open: boolean;
  playStart?: TutorialPlayStart;
  initialProgress?: NanpureTutorialProgress;
  onClose: () => void;
};

type NanpureTutorialProgress = TutorialProgress<
  NanpureTutorialRuleId,
  NanpureTutorialBoardState
>;

type NanpureTutorialRecall = {
  id: number;
  progress: NanpureTutorialProgress;
};

const NEXT_STEP_CUE_DELAY_MS = 900;

const noNotes: NanpureNotes = Array.from(
  { length: NANPURE_TUTORIAL_GIVENS.length },
  () => [],
);

const goalBoardState = nanpureTutorial.goal();

const gameProgressByPhase = {
  intro: "playing",
  playing: "playing",
  solved: "clearing",
  completed: "result",
} as const satisfies Record<TutorialPhase, GameProgress>;

function getCueDelayMs(
  progress: NanpureTutorialProgress,
  guiding: boolean,
): number | null {
  if (progress.phase !== "playing") {
    return null;
  }
  if (!guiding) {
    return null;
  }
  const { lastMove } = progress.boardState;
  return lastMove?.fitsStep && lastMove.reasonUnits.length > 0
    ? NEXT_STEP_CUE_DELAY_MS
    : 0;
}

function getMoveCues({
  lastMove,
  moveCount,
}: NanpureTutorialBoardState): NanpureCellCue[] {
  return lastMove?.fitsStep
    ? [{ cellIndex: lastMove.cellIndex, kind: "fitted", id: moveCount }]
    : [];
}

function getHintCue(
  cellIndex: number,
  recallId: number | null,
): NanpureCellCue {
  return recallId === null
    ? { cellIndex, kind: "hint", id: 0 }
    : { cellIndex, kind: "recall", id: recallId };
}

const noFocus: NanpureTutorialFocus = { cellIndices: [], units: [] };

function getHintFocus(hint: NanpureTutorialHint | null): NanpureTutorialFocus {
  switch (hint?.kind) {
    case undefined:
    case "wrong-digit":
      return noFocus;
    case "last-empty":
      return { cellIndices: [], units: [hint.unit] };
    case "placement":
      return {
        cellIndices: hint.placement.eliminatingCellIndices,
        units: [hint.placement.block],
      };
  }
}

function getHintCellIndex(hint: NanpureTutorialHint | null): number | null {
  return hint?.kind === "wrong-digit" || hint?.kind === "last-empty"
    ? hint.cellIndex
    : null;
}

function getHintMessage(
  hint: NanpureTutorialHint | null,
): TutorialMessage | null {
  return hint === null || hint.kind === "wrong-digit" ? null : hint.message;
}

function getBoardSpotlight(
  focus: NanpureTutorialFocus,
  conflictCellIndices: readonly number[],
): NanpureBoardSpotlight | null {
  if (focus.units.length === 0 && conflictCellIndices.length === 0) {
    return null;
  }
  const unitCellIndices = new Set(
    focus.units.flatMap(getNanpureTutorialUnitCellIndices),
  );
  return {
    // まとまりの形で抜くマスを、マスとして重ねて抜かない。
    cellIndices: [...focus.cellIndices, ...conflictCellIndices].filter(
      (cellIndex) => !unitCellIndices.has(cellIndex),
    ),
    units: focus.units,
  };
}

export function NanpureTutorial({
  open,
  playStart,
  initialProgress,
  onClose,
}: NanpureTutorialProps) {
  const [progress, setProgress] = useState<NanpureTutorialProgress>(
    () => initialProgress ?? startTutorial(nanpureTutorial),
  );
  const [selectedCellIndex, setSelectedCellIndex] = useState<number | null>(
    null,
  );
  const [hintRequestedProgress, setHintRequestedProgress] =
    useState<NanpureTutorialProgress | null>(null);
  const [idleProgress, setIdleProgress] =
    useState<NanpureTutorialProgress | null>(null);
  // `id` は、もう一度始めても本番の効果音が同じ知らせとみなさないよう、開いている間ずっと増やす。
  const [operation, setOperation] = useState<NanpureOperation | null>(null);
  const nextOperationIdRef = useRef(1);
  const [recall, setRecall] = useState<NanpureTutorialRecall | null>(null);
  const situation = getTutorialSituation(nanpureTutorial, progress);
  const { step } = situation;
  const guiding = step !== null;
  const { boardState } = progress;
  const playing = progress.phase === "playing";
  const cleared = progress.phase === "solved" || progress.phase === "completed";
  const recallId = recall?.progress === progress ? recall.id : null;
  const stepCellSelected =
    guiding &&
    selectedCellIndex !== null &&
    isNanpureTutorialCellSelectable(situation, boardState, selectedCellIndex);
  const cueDelayMs = getCueDelayMs(progress, guiding);
  const cueShown =
    cueDelayMs === 0 ||
    (cueDelayMs !== null && idleProgress === progress) ||
    (playing && guiding && (recallId !== null || stepCellSelected));
  const wrongCellIndex =
    playing && progress.violated && !boardState.lastMove?.violated
      ? findNanpureTutorialWrongCellIndex(situation, boardState)
      : null;
  const hintRequestable = wrongCellIndex === null && playing && !guiding;
  const idleHint =
    hintRequestable && hintRequestedProgress === progress
      ? findNanpureTutorialHint(situation, boardState)
      : null;
  const freePlayHintCellIndex = wrongCellIndex ?? getHintCellIndex(idleHint);
  const boardSpotlight = playing
    ? getBoardSpotlight(
        getShownFocus(),
        getNanpureTutorialConflictCellIndices(situation, boardState),
      )
    : null;

  // 前の手の決め手を次の手の決め手と読み違えないよう、印と同じ時に切り替える。
  function getShownFocus(): NanpureTutorialFocus {
    if (!guiding) {
      return getHintFocus(idleHint);
    }
    const { lastMove } = boardState;
    return cueShown
      ? (getNanpureTutorialStepFocus(situation, boardState) ?? noFocus)
      : {
          cellIndices: lastMove ? [lastMove.cellIndex] : [],
          units: lastMove?.reasonUnits ?? [],
        };
  }
  const heldStep =
    playing && guiding && !cueShown
      ? (nanpureTutorial.steps[progress.stepIndex - 1] ?? null)
      : null;
  const selectedIsEditable =
    selectedCellIndex !== null &&
    NANPURE_TUTORIAL_GIVENS[selectedCellIndex] === null;
  const completedDigits = getNanpureTutorialCompletedDigits(boardState);

  useNanpureSoundEffects(operation, gameProgressByPhase[progress.phase]);

  useEffect(() => {
    if (!open || cueDelayMs === null || cueDelayMs === 0) {
      return;
    }
    const timer = window.setTimeout(
      () => setIdleProgress(progress),
      cueDelayMs,
    );
    return () => window.clearTimeout(timer);
  }, [open, progress, cueDelayMs]);

  const handleClearAnimationComplete = useCallback(() => {
    setProgress(completeTutorial);
  }, []);

  function handleIntroEnd(): void {
    setProgress(finishTutorialIntro);
  }

  function recallCue(): void {
    setRecall((current) => ({ id: (current?.id ?? 0) + 1, progress }));
  }

  function handleSelectCell(cellIndex: number): void {
    if (!playing) {
      return;
    }
    if (!isNanpureTutorialCellSelectable(situation, boardState, cellIndex)) {
      recallCue();
      return;
    }
    setRecall(null);
    setSelectedCellIndex(cellIndex);
  }

  function handleInputDigit(digit: NanpureDigit): void {
    if (selectedCellIndex === null) {
      return;
    }
    const next = performTutorialAction(nanpureTutorial, progress, {
      cellIndex: selectedCellIndex,
      digit,
    });
    if (next === progress) {
      if (guiding) {
        recallCue();
      }
      return;
    }
    setProgress(next);
    setOperation(
      createNanpureDigitOperation(
        nextOperationIdRef.current++,
        getNanpureTutorialMistakeCellIndices(next.boardState).includes(
          selectedCellIndex,
        ),
      ),
    );
    if (next.stepIndex !== progress.stepIndex || next.phase !== "playing") {
      setSelectedCellIndex(null);
    }
  }

  function restart(): void {
    setIdleProgress(null);
    setHintRequestedProgress(null);
    setRecall(null);
    setOperation(null);
    setSelectedCellIndex(null);
    setProgress(startTutorial(nanpureTutorial));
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

  function renderBoard({
    scene,
    playing: scenePlaying,
    onSceneEnd,
  }: TutorialStageBoardIntro) {
    const goalShown = scene === "goal" || (scene === "start" && scenePlaying);
    const shownBoardState = goalShown ? goalBoardState : boardState;
    const stepMarkShown = playing
      ? guiding && cueShown
      : step !== null && scene === null;
    const stepCellIndex = stepMarkShown
      ? getNanpureTutorialStepCellIndex(situation, boardState)
      : null;
    const hintCellIndex = stepCellIndex ?? freePlayHintCellIndex;
    // 指が決め手になる隣の数字を隠すため。
    const cellCues: NanpureCellCue[] = playing
      ? [
          ...getMoveCues(boardState),
          ...(hintCellIndex === null
            ? []
            : [getHintCue(hintCellIndex, recallId)]),
        ]
      : stepCellIndex === null
        ? []
        : [{ cellIndex: stepCellIndex, kind: "hint", id: 0 }];
    const cuedDigit = stepMarkShown
      ? getNanpureTutorialCuedDigit(situation, selectedCellIndex)
      : null;

    return (
      <div className="flex w-[min(100cqw,calc(100cqh-3.5rem),28rem)] flex-col gap-2">
        <BoardClearAnimation
          active={
            progress.phase === "solved" || (scene === "goal" && scenePlaying)
          }
          cleared={cleared}
          onComplete={
            scene === "goal" ? onSceneEnd : handleClearAnimationComplete
          }
          animate={animateNanpureClear}
        >
          <NanpureTutorialRewind
            active={scene === "start" && scenePlaying}
            onComplete={onSceneEnd}
          >
            <NanpureBoard
              board={shownBoardState.board}
              clues={NANPURE_TUTORIAL_GIVENS}
              notes={noNotes}
              selectedCellIndex={goalShown ? null : selectedCellIndex}
              conflictCellIndices={getNanpureTutorialConflictCellIndices(
                situation,
                shownBoardState,
              )}
              mistakeCellIndices={getNanpureTutorialMistakeCellIndices(
                shownBoardState,
              )}
              interactionDisabled={!playing}
              cues={goalShown ? [] : cellCues}
              spotlight={goalShown ? null : boardSpotlight}
              onSelectCell={handleSelectCell}
            />
          </NanpureTutorialRewind>
          <div
            {...clearedAwayProps}
            inert={cleared}
            className={clearedAwayClassName}
          >
            <NanpureDigitPad
              canEnterDigit={(playing || cleared) && selectedIsEditable}
              completedDigits={completedDigits}
              pickedDigits={listNanpurePickedDigits({
                notesMode: false,
                answer:
                  selectedCellIndex === null
                    ? null
                    : (boardState.board[selectedCellIndex] ?? null),
                notes: [],
              })}
              cuedDigit={cuedDigit}
              cuedDigitRecallId={recallId}
              size="compact"
              onInputDigit={handleInputDigit}
            />
          </div>
        </BoardClearAnimation>
      </div>
    );
  }

  const finish: TutorialFinish = playStart
    ? {
        entry: "home",
        difficulty: playStart.difficulty,
        onStartPlay: handleStartPlay,
      }
    : { entry: "play", onReturnToPlay: handleClose };

  return (
    <TutorialOverlay
      open={open}
      game={nanpureGameIdentity}
      intro={nanpureTutorial.intro}
      recap={nanpureTutorial.rules.map((rule) => rule.label)}
      message={
        heldStep?.message ??
        (playing && !progress.violated
          ? describeNanpureTutorialMistake(boardState)
          : null) ??
        getHintMessage(idleHint) ??
        (progress.violated
          ? null
          : describeNanpureTutorialStep(
              situation,
              boardState,
              selectedCellIndex,
            )) ??
        getTutorialMessage(nanpureTutorial, progress, {
          entry: finish.entry,
          violationSettled: true,
        })
      }
      phase={progress.phase}
      spotlighting={boardSpotlight !== null}
      progress={
        progress.phase === "solved" || progress.phase === "completed"
          ? 1
          : getNanpureTutorialProgressRatio(boardState)
      }
      progressStepCount={NANPURE_TUTORIAL_PROGRESS_STEP_COUNT}
      finish={finish}
      renderBoard={renderBoard}
      onSkipClear={handleClearAnimationComplete}
      onIntroEnd={handleIntroEnd}
      onRestart={handleRestart}
      renderHowToPlayDialog={(control) => (
        <NanpureHowToPlayDialog {...control} />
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

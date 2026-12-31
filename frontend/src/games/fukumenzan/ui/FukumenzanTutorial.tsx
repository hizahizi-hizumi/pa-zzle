import { useCallback, useEffect, useRef, useState } from "react";

import { BoardClearAnimation } from "@/components/BoardClearAnimation";
import { MemoButton } from "@/components/MemoButton";
import { TutorialCrossFadeIntroScene } from "@/components/TutorialCrossFadeIntroScene";
import { TutorialCue } from "@/components/TutorialCue";
import {
  type TutorialFinish,
  TutorialOverlay,
  type TutorialPlayStart,
  type TutorialStageBoardIntro,
} from "@/components/TutorialOverlay";
import { TutorialSpotlight } from "@/components/TutorialSpotlight";
import type {
  FukumenzanOperation,
  FukumenzanSelection,
} from "@/games/fukumenzan/play/fukumenzan-play-state";
import { getFukumenzanCandidateOperationType } from "@/games/fukumenzan/play/use-fukumenzan-play";
import type { FukumenzanDigit } from "@/games/fukumenzan/puzzle/state";
import {
  canToggleFukumenzanTutorialNotes,
  describeFukumenzanTutorialIgnoredPress,
  describeFukumenzanTutorialMistake,
  describeFukumenzanTutorialStep,
  FUKUMENZAN_TUTORIAL_LETTERS,
  FUKUMENZAN_TUTORIAL_PROBLEM,
  FUKUMENZAN_TUTORIAL_PROGRESS_STEP_COUNT,
  type FukumenzanTutorialAction,
  type FukumenzanTutorialBoardState,
  type FukumenzanTutorialRuleId,
  findFukumenzanTutorialHint,
  fukumenzanTutorial,
  getFukumenzanTutorialCueTarget,
  getFukumenzanTutorialMiscalculatedColumns,
  getFukumenzanTutorialProgressRatio,
  getFukumenzanTutorialViolationLetters,
  isFukumenzanTutorialLetterSelectable,
} from "@/games/fukumenzan/tutorial/tutorial";
import { getFukumenzanBoardSize } from "@/games/fukumenzan/ui/board/equation-grid";
import { FukumenzanCardRow } from "@/games/fukumenzan/ui/board/FukumenzanCardRow";
import { FukumenzanDraggedCard } from "@/games/fukumenzan/ui/board/FukumenzanDraggedCard";
import { FukumenzanEquationBoard } from "@/games/fukumenzan/ui/board/FukumenzanEquationBoard";
import {
  fukumenzanSelectionKeeperAttributes,
  useFukumenzanInput,
} from "@/games/fukumenzan/ui/board/use-fukumenzan-input";
import { FukumenzanHowToPlayDialog } from "@/games/fukumenzan/ui/FukumenzanHowToPlayDialog";
import { fukumenzanGameIdentity } from "@/games/fukumenzan/ui/fukumenzan-game-identity";
import { useFukumenzanSoundEffects } from "@/games/fukumenzan/ui/use-fukumenzan-sound-effects";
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

type FukumenzanTutorialProps = {
  open: boolean;
  playStart?: TutorialPlayStart;
  initialProgress?: FukumenzanTutorialProgress;
  initialSelection?: FukumenzanSelection;
  initialNotesMode?: boolean;
  onClose: () => void;
};

type FukumenzanTutorialProgress = TutorialProgress<
  FukumenzanTutorialRuleId,
  FukumenzanTutorialBoardState
>;

type FukumenzanTutorialRecall = {
  id: number;
  progress: FukumenzanTutorialProgress;
};

type FukumenzanTutorialNotice = {
  message: TutorialMessage;
  progress: FukumenzanTutorialProgress;
};

/** 札の並びと、メモの段と、その上のすき間を合わせた高さ。 */
const INPUT_HEIGHT = "11.25rem";

const boardSize = getFukumenzanBoardSize(
  FUKUMENZAN_TUTORIAL_PROBLEM,
  INPUT_HEIGHT,
);

const NEXT_STEP_CUE_DELAY_MS = 900;

const goalBoardState = fukumenzanTutorial.goal();

const gameProgressByPhase = {
  intro: "playing",
  playing: "playing",
  solved: "clearing",
  completed: "result",
} as const satisfies Record<TutorialPhase, GameProgress>;

function createOperation(
  id: number,
  action: FukumenzanTutorialAction,
  boardState: FukumenzanTutorialBoardState,
): FukumenzanOperation {
  switch (action.type) {
    case "place":
      return { id, type: "placed" };
    case "return":
      return { id, type: "returned" };
    case "candidate":
      return {
        id,
        type: getFukumenzanCandidateOperationType(
          boardState.puzzleState,
          action.letter,
          action.digit,
        ),
      };
  }
}

export function FukumenzanTutorial({
  open,
  playStart,
  initialProgress,
  initialSelection = null,
  initialNotesMode = false,
  onClose,
}: FukumenzanTutorialProps) {
  const [progress, setProgress] = useState<FukumenzanTutorialProgress>(
    () => initialProgress ?? startTutorial(fukumenzanTutorial),
  );
  const [selection, setSelection] =
    useState<FukumenzanSelection>(initialSelection);
  const [notesMode, setNotesMode] = useState(initialNotesMode);
  const [hintRequestedProgress, setHintRequestedProgress] =
    useState<FukumenzanTutorialProgress | null>(null);
  const [idleProgress, setIdleProgress] =
    useState<FukumenzanTutorialProgress | null>(null);
  const [recall, setRecall] = useState<FukumenzanTutorialRecall | null>(null);
  const [notice, setNotice] = useState<FukumenzanTutorialNotice | null>(null);
  // 盤面を変えずに終わった手の直後に、入力が選びを外そうとしても、遊ぶ人の選びを保つ。
  const keepsSelectionRef = useRef(false);
  // `id` は、もう一度始めても本番の効果音が同じ知らせとみなさないよう、開いている間ずっと増やす。
  const [operation, setOperation] = useState<FukumenzanOperation | null>(null);
  const nextOperationIdRef = useRef(1);
  const playBodyRef = useRef<HTMLDivElement>(null);

  const situation = getTutorialSituation(fukumenzanTutorial, progress);
  const { step } = situation;
  const guiding = step !== null;
  const { boardState } = progress;
  const playing = progress.phase === "playing";
  const cleared = progress.phase === "solved" || progress.phase === "completed";
  const recallId = recall?.progress === progress ? recall.id : null;
  const cueDelayMs =
    playing && boardState.lastMove?.fitsStep ? NEXT_STEP_CUE_DELAY_MS : 0;
  const cueShown =
    cueDelayMs === 0 || idleProgress === progress || recallId !== null;
  const heldStep =
    playing && !cueShown
      ? (fukumenzanTutorial.steps[progress.stepIndex - 1] ?? null)
      : null;
  const hintRequestable = playing && !guiding && heldStep === null;
  const hint =
    hintRequestable && hintRequestedProgress === progress
      ? findFukumenzanTutorialHint(situation, boardState)
      : null;
  const selectedLetter = selection?.kind === "letter" ? selection.letter : null;
  const cueTarget =
    playing && cueShown
      ? getFukumenzanTutorialCueTarget(situation, { notesMode, selectedLetter })
      : null;
  const shownNotice = notice?.progress === progress ? notice.message : null;
  const mistake = playing
    ? describeFukumenzanTutorialMistake(situation, boardState)
    : null;
  const violationLetters =
    playing && !guiding && progress.violated && hint === null
      ? getFukumenzanTutorialViolationLetters(situation, boardState)
      : [];
  const cuedLetter = cueTarget?.kind === "letter" ? cueTarget.letter : null;
  const markedLetters =
    cuedLetter !== null
      ? [cuedLetter]
      : hint !== null
        ? [hint.letter]
        : violationLetters;
  const pointedLetter = progress.violated
    ? null
    : (hint?.letter ??
      (cuedLetter !== null && selectedLetter !== cuedLetter && mistake === null
        ? cuedLetter
        : null));
  const stepPointer = cuedLetter !== null ? (step?.pointer ?? null) : null;
  const spotlitPlaces = !playing
    ? []
    : heldStep !== null
      ? (boardState.lastMove?.reasonPlaces ?? [])
      : guiding
        ? (step?.reasonPlaces ?? [])
        : hint?.kind === "wrong-digit"
          ? []
          : (hint?.reasonPlaces ?? []);
  const spotlighting = spotlitPlaces.length > 0;
  const acknowledgedLetter =
    playing && boardState.lastMove?.fitsStep
      ? boardState.lastMove.letter
      : null;

  useFukumenzanSoundEffects(operation, gameProgressByPhase[progress.phase]);

  useEffect(() => {
    if (!open || cueDelayMs === 0) {
      return;
    }
    const timer = window.setTimeout(
      () => setIdleProgress(progress),
      cueDelayMs,
    );
    return () => window.clearTimeout(timer);
  }, [open, progress, cueDelayMs]);

  function recallCue(): void {
    if (guiding) {
      setRecall((current) => ({ id: (current?.id ?? 0) + 1, progress }));
    }
  }

  function keepSelection(): void {
    keepsSelectionRef.current = true;
    queueMicrotask(() => {
      keepsSelectionRef.current = false;
    });
  }

  function notify(message: TutorialMessage | null): void {
    setNotice(message === null ? null : { message, progress });
  }

  function perform(action: FukumenzanTutorialAction): void {
    const next = performTutorialAction(fukumenzanTutorial, progress, action);
    // 札を運んだ手は、入力が先に選びを外しているので、打つ前の選びに戻す。
    if (next === progress) {
      recallCue();
      keepSelection();
      setSelection(selection);
      if (action.type === "place") {
        notify(
          describeFukumenzanTutorialIgnoredPress(situation, boardState, {
            kind: "place",
            letter: action.letter,
            digit: action.digit,
          }),
        );
      }
      return;
    }
    setNotice(null);
    setRecall(null);
    setProgress(next);
    setOperation(
      createOperation(nextOperationIdRef.current++, action, next.boardState),
    );
    if (next.stepIndex !== progress.stepIndex || next.phase !== "playing") {
      setSelection(null);
      return;
    }
    if (guiding && action.letter === step?.letter && action.type !== "return") {
      keepSelection();
      setSelection({ kind: "letter", letter: action.letter });
    }
  }

  function handlePressUsedSlot(letter: number, digit: FukumenzanDigit): void {
    recallCue();
    notify(
      describeFukumenzanTutorialIgnoredPress(situation, boardState, {
        kind: "used-slot",
        letter,
        digit,
      }),
    );
  }

  function handleSelectionChange(nextSelection: FukumenzanSelection): void {
    if (nextSelection === null && keepsSelectionRef.current) {
      keepsSelectionRef.current = false;
      return;
    }
    if (
      nextSelection?.kind === "letter" &&
      !isFukumenzanTutorialLetterSelectable(situation, nextSelection.letter)
    ) {
      recallCue();
      return;
    }
    setSelection(nextSelection);
  }

  function handleToggleNotesMode(): void {
    if (!canToggleFukumenzanTutorialNotes(situation, notesMode)) {
      recallCue();
      return;
    }
    setRecall(null);
    setNotice(null);
    setNotesMode((current) => !current);
  }

  const input = useFukumenzanInput({
    puzzleState: boardState.puzzleState,
    interactionDisabled: !playing,
    notesMode,
    selection,
    onSelectionChange: handleSelectionChange,
    onPlaceDigit: (letter, digit) => perform({ type: "place", letter, digit }),
    onReturnDigit: (letter) => perform({ type: "return", letter }),
    onToggleCandidate: (letter, digit) =>
      perform({ type: "candidate", letter, digit }),
    onPressUsedSlot: guiding ? handlePressUsedSlot : undefined,
    releaseAreaRef: playBodyRef,
  });

  const handleClearAnimationComplete = useCallback(() => {
    setProgress(completeTutorial);
  }, []);

  function handleIntroEnd(): void {
    setProgress(finishTutorialIntro);
  }

  function restart(): void {
    setIdleProgress(null);
    setHintRequestedProgress(null);
    setRecall(null);
    setNotice(null);
    setOperation(null);
    setSelection(null);
    setNotesMode(false);
    setProgress(startTutorial(fukumenzanTutorial));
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

  function renderPointer() {
    return (
      <TutorialCue kind="pointer" placement="center" recallId={recallId} />
    );
  }

  function renderTileCue({
    letter,
    place,
    last,
  }: {
    letter: number;
    place: number;
    last: boolean;
  }) {
    const marked = markedLetters.includes(letter);
    return (
      <>
        <TutorialSpotlight
          active={spotlighting && (marked || spotlitPlaces.includes(place))}
          className="inset-0"
        />
        {/* マスはすき間なく並ぶので、印の縁が筆算の線や隣のマスを覆わないよう、マスの内側に付ける。 */}
        {marked && (
          <span className="pointer-events-none absolute inset-[3px] rounded-sm">
            {pointedLetter === letter &&
            (stepPointer === null ? last : stepPointer.place === place) ? (
              <TutorialCue
                kind="pointer"
                placement={stepPointer?.placement ?? "center"}
                recallId={recallId}
              />
            ) : (
              <TutorialCue kind="mark" recallId={recallId} />
            )}
          </span>
        )}
        {acknowledgedLetter === letter && (
          <TutorialCue kind="acknowledgement" id={boardState.moveCount} />
        )}
      </>
    );
  }

  function renderBoard({
    scene,
    playing: scenePlaying,
    onSceneEnd,
  }: TutorialStageBoardIntro) {
    const cuedDigit: FukumenzanDigit | null =
      cueTarget?.kind === "card" ? cueTarget.digit : null;
    return (
      <div ref={playBodyRef} className="size-full">
        <div className="size-full pt-2 [container-type:size]">
          <div
            className="mx-auto flex min-h-full flex-col justify-center"
            style={{ width: boardSize.width }}
          >
            <BoardClearAnimation
              active={progress.phase === "solved"}
              cleared={cleared}
              onComplete={handleClearAnimationComplete}
            >
              {/* マスと札を指す指は下へはみ出す。導入から替わる間は重なりの順が盤の中に閉じるので、盤・札の順に下の段より前に出す。 */}
              <div
                className="relative z-2"
                style={{ height: boardSize.height }}
              >
                <TutorialCrossFadeIntroScene
                  scene={scene}
                  playing={scenePlaying}
                  onSceneEnd={onSceneEnd}
                >
                  {(showsGoal) => (
                    <FukumenzanEquationBoard
                      problem={FUKUMENZAN_TUTORIAL_PROBLEM}
                      letters={FUKUMENZAN_TUTORIAL_LETTERS}
                      puzzleState={
                        showsGoal
                          ? goalBoardState.puzzleState
                          : boardState.puzzleState
                      }
                      leadingZeroLetters={[]}
                      miscalculatedColumns={
                        showsGoal
                          ? []
                          : getFukumenzanTutorialMiscalculatedColumns(
                              situation,
                              boardState,
                            )
                      }
                      selection={showsGoal ? null : input.selection}
                      drag={showsGoal ? null : input.drag}
                      interactionDisabled={showsGoal || !playing}
                      getLetterHandlers={input.getLetterHandlers}
                      renderTileCue={showsGoal ? undefined : renderTileCue}
                      spotlighting={!showsGoal && spotlighting}
                    />
                  )}
                </TutorialCrossFadeIntroScene>
              </div>
              <div
                data-clear="vanish"
                inert={cleared}
                className="group-data-cleared/clear:opacity-0"
              >
                <div className="relative z-1 pt-4.5">
                  <FukumenzanCardRow
                    letters={FUKUMENZAN_TUTORIAL_LETTERS}
                    puzzleState={
                      scene === "goal"
                        ? goalBoardState.puzzleState
                        : boardState.puzzleState
                    }
                    selection={input.selection}
                    drag={input.drag}
                    interactionDisabled={!playing && !cleared}
                    notesMode={notesMode}
                    getCardHandlers={input.getCardHandlers}
                    getEmptySlotHandlers={input.getEmptySlotHandlers}
                    hint={
                      cuedDigit === null
                        ? null
                        : { digit: cuedDigit, content: renderPointer() }
                    }
                  />
                </div>
                <div className="flex justify-end pt-3.5">
                  <div
                    className="flex"
                    {...fukumenzanSelectionKeeperAttributes}
                  >
                    <MemoButton
                      active={notesMode}
                      disabled={!playing && !cleared}
                      overlay={
                        cueTarget?.kind === "notes" ? renderPointer() : null
                      }
                      onToggle={handleToggleNotesMode}
                    />
                  </div>
                </div>
              </div>
            </BoardClearAnimation>
          </div>
        </div>
        {input.drag && <FukumenzanDraggedCard drag={input.drag} />}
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
      game={fukumenzanGameIdentity}
      intro={fukumenzanTutorial.intro}
      recap={fukumenzanTutorial.rules.map((rule) => rule.label)}
      message={
        heldStep?.message ??
        shownNotice ??
        (progress.violated ? null : mistake) ??
        hint?.message ??
        (progress.violated
          ? null
          : describeFukumenzanTutorialStep(situation, boardState, notesMode)) ??
        getTutorialMessage(fukumenzanTutorial, progress, {
          entry: finish.entry,
          violationSettled: true,
        })
      }
      phase={progress.phase}
      spotlighting={spotlighting}
      progress={
        progress.phase === "solved" || progress.phase === "completed"
          ? 1
          : getFukumenzanTutorialProgressRatio(progress.stepIndex)
      }
      progressStepCount={FUKUMENZAN_TUTORIAL_PROGRESS_STEP_COUNT}
      finish={finish}
      renderBoard={renderBoard}
      onSkipClear={handleClearAnimationComplete}
      onIntroEnd={handleIntroEnd}
      onRestart={handleRestart}
      renderHowToPlayDialog={(control) => (
        <FukumenzanHowToPlayDialog {...control} />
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

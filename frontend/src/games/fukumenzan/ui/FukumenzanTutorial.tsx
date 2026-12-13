import { Pencil } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { PlayActionButton } from "@/components/PlayActionButton";
import { TutorialCrossFadeIntroScene } from "@/components/TutorialCrossFadeIntroScene";
import { TutorialCue } from "@/components/TutorialCue";
import {
  type TutorialFinish,
  TutorialOverlay,
  type TutorialPlayStart,
  type TutorialStageBoardIntro,
} from "@/components/TutorialOverlay";
import { TutorialSpotlight } from "@/components/TutorialSpotlight";
import pictogramSvg from "@/games/fukumenzan/assets/pictogram.svg?raw";
import { FUKUMENZAN_DISPLAY_NAME } from "@/games/fukumenzan/display-name";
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
import { FukumenzanCardRow } from "@/games/fukumenzan/ui/board/FukumenzanCardRow";
import { FukumenzanDraggedCard } from "@/games/fukumenzan/ui/board/FukumenzanDraggedCard";
import { FukumenzanEquationBoard } from "@/games/fukumenzan/ui/board/FukumenzanEquationBoard";
import {
  fukumenzanSelectionKeeperAttributes,
  useFukumenzanInput,
} from "@/games/fukumenzan/ui/board/use-fukumenzan-input";
import { FukumenzanGround } from "@/games/fukumenzan/ui/FukumenzanGround";
import { FukumenzanHowToPlayDialog } from "@/games/fukumenzan/ui/FukumenzanHowToPlayDialog";
import { fukumenzanToneClassNames } from "@/games/fukumenzan/ui/fukumenzan-tone";
import { FUKUMENZAN_INPUT_LABELS } from "@/games/fukumenzan/ui/input-labels";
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
  /** 開いたときの進行。渡さなければ入口から始める。閉じる・もう一度では、渡した進行によらず始めからにする。 */
  initialProgress?: FukumenzanTutorialProgress;
  /** 開いたときの選び。渡さなければ何も選ばずに始める。閉じる・もう一度では、渡した選びによらず外す。 */
  initialSelection?: FukumenzanSelection;
  /** 開いたときのメモの切り替え。渡さなければオフで始める。閉じる・もう一度では、渡した値によらずオフにする。 */
  initialNotesMode?: boolean;
  onClose: () => void;
};

type FukumenzanTutorialProgress = TutorialProgress<
  FukumenzanTutorialRuleId,
  FukumenzanTutorialBoardState
>;

/**
 * 手を引いている間に印の無い所を押されたときの、印の押し直し。
 * `id` は押されるたびに増やし、続けて押されても押し直す。
 */
type FukumenzanTutorialRecall = {
  id: number;
  progress: FukumenzanTutorialProgress;
};

/** 手を引いている間に、盤面を変えずに終わった手への一言。同じ進みの間だけ出す。 */
type FukumenzanTutorialNotice = {
  message: TutorialMessage;
  progress: FukumenzanTutorialProgress;
};

/** 入れた文字と決め手の桁を残して見せてから、次の印とその決め手に替える。 */
const NEXT_STEP_CUE_DELAY_MS = 900;

const goalBoardState = fukumenzanTutorial.goal();

/** 解けた式の演出の間を完成演出として、完成の音を鳴らす。 */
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
  const recallId = recall?.progress === progress ? recall.id : null;
  // 手順を終えた手の後は、入れた文字と決め手を少し見せてから、次の手順か手を離した後の一言に替える。
  const cueDelayMs =
    playing && boardState.lastMove?.fitsStep ? NEXT_STEP_CUE_DELAY_MS : 0;
  const cueShown =
    cueDelayMs === 0 || idleProgress === progress || recallId !== null;
  const heldStep =
    playing && !cueShown
      ? (fukumenzanTutorial.steps[progress.stepIndex - 1] ?? null)
      : null;
  // 手を離した後は、自分で解いている間に割り込まないよう、手がかりは求められたときだけ見せる。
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
  // 手を離した後に足し算が合わなくなったら、合わない桁の中で遊ぶ人が札を入れた文字の全部に、直す所の印を付ける。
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
  // 指は、次に押す文字を選ぶまでだけ出す。選んだ後と、入れた札が合わない間は、札の選びや赤い線を隠さないよう輪郭だけにする。
  // 手がかりも、足し算が合わない間は赤い線を隠さないよう輪郭だけにする。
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

  useFukumenzanSoundEffects(
    operation,
    gameProgressByPhase[progress.phase],
    FUKUMENZAN_TUTORIAL_PROBLEM.result.length,
  );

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
    // 手を引いている間に印の無い手を打たれたら、盤面も選びも変えず、印の線を短く濃くして目を向けさせ、要るときは一言を添える。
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
    // 手順を終えたら選びを外し、次の印へ目を向けさせる。
    if (next.stepIndex !== progress.stepIndex || next.phase !== "playing") {
      setSelection(null);
      return;
    }
    // 手順の文字に答えと違う札を入れたときと、候補を書いたときは、その文字を選んだままにする。次に押した札で入れ替わり、
    // 書いた候補はもう一度押すと消える。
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
    // 手を引いている間に印の無い文字を押されたら、赤は使わず、印の線を短く濃くして目を向けさせる。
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

  // ゴールはもう見せたので、入口を通さずに最初の手順から始める。
  function handleRestart(): void {
    restart();
    setProgress(finishTutorialIntro);
  }

  // 終えたかどうかは残さないので、閉じたら次に開いたとき入口から始まるようにする。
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
    result,
  }: {
    letter: number;
    place: number;
    last: boolean;
    result: boolean;
  }) {
    const marked = markedLetters.includes(letter);
    return (
      <>
        <TutorialSpotlight
          active={spotlighting && (marked || spotlitPlaces.includes(place))}
          className="inset-[6%] rounded-[14%]"
        />
        {/* 指は文字の最後（いちばん下）のマスにだけ添え、ほかのマスは輪郭だけにする。 */}
        {/* 答えの行のマスでは、マスの中の候補と決め手の桁を隠さないよう、下の何も無い所から指す。 */}
        {marked &&
          (pointedLetter === letter &&
          (stepPointer === null ? last : stepPointer.place === place) ? (
            <TutorialCue
              kind="pointer"
              placement={
                stepPointer?.placement ?? (result ? "below" : "center")
              }
              recallId={recallId}
            />
          ) : (
            <TutorialCue kind="mark" recallId={recallId} />
          ))}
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
      <div
        ref={playBodyRef}
        className="mx-auto flex size-full max-w-sm flex-col gap-2 pb-2 sm:max-w-3xl"
      >
        <div className="flex min-h-0 flex-1 items-center justify-center [container-type:size]">
          <TutorialCrossFadeIntroScene
            scene={scene}
            playing={scenePlaying}
            onSceneEnd={onSceneEnd}
          >
            {(showsGoal) => (
              <div className="flex size-full items-center justify-center [container-type:size]">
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
                  clearing={!showsGoal && progress.phase === "solved"}
                  interactionDisabled={showsGoal || !playing}
                  getLetterHandlers={input.getLetterHandlers}
                  onClearAnimationComplete={handleClearAnimationComplete}
                  renderTileCue={showsGoal ? undefined : renderTileCue}
                  framedLetters={showsGoal ? [] : markedLetters}
                  spotlighting={!showsGoal && spotlighting}
                />
              </div>
            )}
          </TutorialCrossFadeIntroScene>
        </div>
        <div className="mx-auto grid w-full max-w-sm shrink-0 grid-cols-2">
          {/* 本番と同じく、メモの切り替えは札の並びの上の右に置く。待ったはチュートリアルでは使わない。 */}
          <div
            className="col-start-2 grid"
            {...fukumenzanSelectionKeeperAttributes}
          >
            <PlayActionButton
              icon={<Pencil />}
              tone={fukumenzanToneClassNames.notesToggle}
              label={FUKUMENZAN_INPUT_LABELS.notes}
              active={notesMode}
              onClick={handleToggleNotesMode}
              disabled={!playing}
              overlay={cueTarget?.kind === "notes" ? renderPointer() : null}
            />
          </div>
        </div>
        <div className="shrink-0">
          <FukumenzanCardRow
            puzzleState={
              scene === "goal"
                ? goalBoardState.puzzleState
                : boardState.puzzleState
            }
            selection={input.selection}
            drag={input.drag}
            interactionDisabled={!playing}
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
      presentation="stage"
      open={open}
      title={FUKUMENZAN_DISPLAY_NAME}
      pictogramSvg={pictogramSvg}
      background={<FukumenzanGround />}
      intro={fukumenzanTutorial.intro}
      recap={fukumenzanTutorial.rules.map((rule) => rule.label)}
      message={
        // 手順を終えた手の決め手を残して見せる間は、一言も終えた手順のままにし、次の印と一緒に替える。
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

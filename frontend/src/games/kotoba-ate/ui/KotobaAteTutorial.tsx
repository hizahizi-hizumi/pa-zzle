import {
  type ReactNode,
  useCallback,
  useEffect,
  useEffectEvent,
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
import { KOTOBA_ATE_DISPLAY_NAME } from "@/games/kotoba-ate/display-name";
import type { KotobaAteOperation } from "@/games/kotoba-ate/play/kotoba-ate-play-state";
import {
  getChangeableKotobaAteKana,
  type KotobaAteKanaSource,
} from "@/games/kotoba-ate/puzzle/draft";
import {
  KOTOBA_ATE_GUESS_LIMIT,
  listKotobaAteCarriedKana,
  listKotobaAteOpenedKana,
} from "@/games/kotoba-ate/puzzle/rules";
import {
  describeKotobaAteTutorialFreePlay,
  describeKotobaAteTutorialPress,
  findKotobaAteTutorialHint,
  findKotobaAteTutorialPress,
  isKotobaAteTutorialDraftReplaceable,
  KOTOBA_ATE_TUTORIAL_ANSWER_SPELLING,
  KOTOBA_ATE_TUTORIAL_PROGRESS_STEP_COUNT,
  type KotobaAteTutorialAction,
  type KotobaAteTutorialBoardState,
  type KotobaAteTutorialKey,
  type KotobaAteTutorialMove,
  type KotobaAteTutorialPlace,
  type KotobaAteTutorialRuleId,
  kotobaAteTutorial,
  listKotobaAteTutorialMarkedWords,
} from "@/games/kotoba-ate/tutorial/tutorial";
import { KotobaAteClearAnimation } from "@/games/kotoba-ate/ui/board/clear/KotobaAteClearAnimation";
import { KotobaAteBoard } from "@/games/kotoba-ate/ui/board/KotobaAteBoard";
import { revealedKotobaAteWord } from "@/games/kotoba-ate/ui/board/use-word-reveal";
import { KotobaAteGround } from "@/games/kotoba-ate/ui/KotobaAteGround";
import { KotobaAteHowToPlayDialog } from "@/games/kotoba-ate/ui/KotobaAteHowToPlayDialog";
import { KotobaAteKeyboard } from "@/games/kotoba-ate/ui/keyboard/KotobaAteKeyboard";
import {
  findKotobaAteRowIndex,
  kotobaAteKeyColumns,
} from "@/games/kotoba-ate/ui/keyboard/key-layout";
import { useKotobaAteInput } from "@/games/kotoba-ate/ui/keyboard/use-kotoba-ate-input";
import { useWideScreen } from "@/games/kotoba-ate/ui/keyboard/use-wide-screen";
import { kotobaAteGroundDesign } from "@/games/kotoba-ate/ui/kotoba-ate-ground-design";
import { kotobaAtePictogram } from "@/games/kotoba-ate/ui/kotoba-ate-pictogram";
import { useKotobaAteReply } from "@/games/kotoba-ate/ui/use-kotoba-ate-reply";
import { useKotobaAteSoundEffects } from "@/games/kotoba-ate/ui/use-kotoba-ate-sound-effects";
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
import { cn } from "@/lib/utils";

type KotobaAteTutorialProps = {
  open: boolean;
  playStart?: TutorialPlayStart;
  initialProgress?: KotobaAteTutorialProgress;
  onClose: () => void;
};

type KotobaAteTutorialProgress = TutorialProgress<
  KotobaAteTutorialRuleId,
  KotobaAteTutorialBoardState
>;

/** 手の結果を読み終えるまで、前の一言のまま待つ。 */
type HeldView = {
  progress: KotobaAteTutorialProgress;
  shown: KotobaAteTutorialProgress;
  message: TutorialMessage;
};

/** 手を離してから1回外しても、前の言葉を縮めずに見せる。 */
const TUTORIAL_ROW_CAPACITY = 3;
const TYPED_HOLD_MS = 600;
/** 返事が出そろってから、次の一言に替えるまでの間。 */
const REPLY_READ_MS = 900;
/** 押す所を自分で探す手順で、手が止まってから次に押す所を示すまでの間。 */
const SEARCH_IDLE_MS = 12_000;
/** 回数を使い切った盤面と一言を読み終えてから、手を離した所へ戻すまでの間。 */
const EXHAUSTED_READ_MS = 2_600;

const gameProgressByPhase = {
  intro: "playing",
  playing: "playing",
  solved: "clearing",
  completed: "result",
} as const satisfies Record<TutorialPhase, GameProgress>;

const allColumns = kotobaAteKeyColumns.flatMap(([top]) => top ?? []);
const goalBoardState = kotobaAteTutorial.goal();

/** 下のキーを指す指が一言に重ならないよう、キーの下に空ける高さ。 */
const KEYBOARD_BOTTOM_ROOM = "0.5rem";

const TABLE_WIDTH = "28rem";
const TABLE_ACTION_HEIGHT = "clamp(2.75rem, 10cqh, 3.25rem)";

const tableKeySize = {
  keyHeight: `clamp(1.75rem, calc((100cqh - ${TABLE_ACTION_HEIGHT} - ${KEYBOARD_BOTTOM_ROOM} - 2.75rem) / 5), 3.25rem)`,
  actionHeight: TABLE_ACTION_HEIGHT,
  keyText: "1.375rem",
};

function createOperation(
  { boardState }: KotobaAteTutorialProgress,
  previousMove: KotobaAteTutorialMove | null,
  id: number,
): KotobaAteOperation | null {
  const { lastMove } = boardState;
  switch (lastMove?.type) {
    case "typed":
    case "changed":
      return {
        id,
        type: lastMove.type,
        passedIndexes: lastMove.passed ? [lastMove.kanaIndex] : [],
      };
    case "rejected":
      return {
        id,
        type: "rejected",
        reason: lastMove.reason,
        changesNotice:
          previousMove?.type !== "rejected" ||
          previousMove.reason !== lastMove.reason,
      };
    case "submitted":
    case "exhausted":
      return {
        id,
        type: "submitted",
        marks: listKotobaAteTutorialMarkedWords(boardState).at(-1)!.marks,
        exhausts: lastMove.type === "exhausted",
      };
    case "returned":
    case "erased":
    case "outside-step":
    case undefined:
      return null;
  }
}

/** 手の結果が見え終わってから、次の一言に替えるまでの間。 */
function getHoldMs({ boardState }: KotobaAteTutorialProgress): number {
  switch (boardState.lastMove?.type) {
    case "typed":
      return TYPED_HOLD_MS;
    case "submitted":
      return REPLY_READ_MS;
    default:
      return 0;
  }
}

function ignoreEndedKey() {}

function isSamePlace(
  { rowIndex, kanaIndex }: KotobaAteTutorialPlace,
  otherRowIndex: number,
  otherKanaIndex: number,
): boolean {
  return rowIndex === otherRowIndex && kanaIndex === otherKanaIndex;
}

export function KotobaAteTutorial({
  open,
  playStart,
  initialProgress,
  onClose,
}: KotobaAteTutorialProps) {
  const [progress, setProgress] = useState<KotobaAteTutorialProgress>(
    () => initialProgress ?? startTutorial(kotobaAteTutorial),
  );
  const [held, setHeld] = useState<HeldView | null>(null);
  // 描き直しを待たずに続けて受けた手も、直前の盤面に順に当てる。
  const latestRef = useRef({ progress, held });
  const [hintRequestedProgress, setHintRequestedProgress] =
    useState<KotobaAteTutorialProgress | null>(null);
  const [idleProgress, setIdleProgress] =
    useState<KotobaAteTutorialProgress | null>(null);
  const [recall, setRecall] = useState<{
    progress: KotobaAteTutorialProgress;
    id: number;
  } | null>(null);
  const [operation, setOperation] = useState<KotobaAteOperation | null>(null);
  const [latestSubmissionId, setLatestSubmissionId] = useState<number | null>(
    null,
  );
  const [returnCount, setReturnCount] = useState(0);
  // `id` は、もう一度始めても本番の効果音が同じ知らせとみなさないよう、開いている間ずっと増やす。
  const nextOperationIdRef = useRef(1);
  const [selectedRowIndex, setSelectedRowIndex] = useState(0);
  const wide = useWideScreen();
  const keyboardAreaRef = useRef<HTMLElement | null>(null);

  const finish: TutorialFinish = playStart
    ? {
        entry: "home",
        difficulty: playStart.difficulty,
        onStartPlay: handleStartPlay,
      }
    : { entry: "play", onReturnToPlay: handleClose };

  const holding = held?.progress === progress;
  const shownProgress = holding ? held.shown : progress;
  const { boardState } = progress;
  const situation = getTutorialSituation(kotobaAteTutorial, progress);
  const { step } = situation;
  const press = findKotobaAteTutorialPress(situation, boardState);
  const playing = progress.phase === "playing";
  const exhausted = boardState.lastMove?.type === "exhausted";
  const searching = playing && press !== null && press.cuedKeys.length === 0;
  const hintRequestable = playing && step === null && !holding && !exhausted;
  const hint =
    hintRequestable && hintRequestedProgress === progress
      ? findKotobaAteTutorialHint(boardState)
      : null;
  const recallId = recall?.progress === progress ? recall.id : null;
  const answerRowSelected =
    wide ||
    press?.answer.type !== "kana" ||
    findKotobaAteRowIndex(press.answer.kana) === selectedRowIndex;
  const keyCue = findKeyCue();
  // 「薄い文字」の意味を伝える手順でほかの文字まで薄めると、どの薄さのことかが分からなくなる。
  const explainsFaintKana = step?.introducedRuleId === "absent";
  const reasonPlaces =
    !playing || holding || explainsFaintKana
      ? []
      : (press?.reasonPlaces ?? hint?.reasonPlaces ?? []);
  const markedWords = listKotobaAteTutorialMarkedWords(boardState);
  const openedKana = listKotobaAteOpenedKana(boardState.problem);
  const { reveal, finishReveal, kanaMarks } = useKotobaAteReply({
    openedKana,
    markedWords,
    submissionId: latestSubmissionId,
    operation,
  });
  // 当たりの演出は、返事を見せ終えてから始める。
  const clearing = progress.phase === "solved" && reveal.settled;

  useKotobaAteSoundEffects(
    operation,
    progress.phase === "solved" && !clearing
      ? "playing"
      : gameProgressByPhase[progress.phase],
  );

  function findKeyCue(): {
    key: KotobaAteTutorialKey;
    choices?: readonly KotobaAteTutorialKey[];
  } | null {
    if (!playing || holding) {
      return null;
    }
    if (press === null) {
      return hint?.key ? { key: hint.key } : null;
    }
    if (searching) {
      return idleProgress === progress ? { key: press.answer } : null;
    }
    return { key: press.answer, choices: press.cuedKeys };
  }

  useEffect(() => {
    if (held === null || !reveal.settled) {
      return;
    }
    const timer = window.setTimeout(() => {
      latestRef.current = { ...latestRef.current, held: null };
      setHeld(null);
    }, getHoldMs(held.progress));
    return () => window.clearTimeout(timer);
  }, [held, reveal.settled]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: 行を選ぶのも手を動かしているうちなので、選び直すたびに待ちを数え直す。
  useEffect(() => {
    if (!open || !searching || holding) {
      return;
    }
    const timer = window.setTimeout(
      () => setIdleProgress(progress),
      SEARCH_IDLE_MS,
    );
    return () => window.clearTimeout(timer);
  }, [open, searching, holding, progress, selectedRowIndex]);

  const returnToHandOff = useEffectEvent(function returnToHandOff() {
    updateView(
      performTutorialAction(kotobaAteTutorial, progress, {
        type: "returnToHandOff",
      }),
      null,
    );
  });

  useEffect(() => {
    if (!open || !exhausted || holding) {
      return;
    }
    const timer = window.setTimeout(() => {
      returnToHandOff();
      setOperation(null);
      setLatestSubmissionId(null);
      setReturnCount((current) => current + 1);
    }, EXHAUSTED_READ_MS);
    return () => window.clearTimeout(timer);
  }, [open, exhausted, holding]);

  function describe(shown: KotobaAteTutorialProgress): TutorialMessage {
    if (shown.phase === "playing" && step === null && !shown.violated) {
      return describeKotobaAteTutorialFreePlay(shown.boardState);
    }
    const described = getTutorialMessage(kotobaAteTutorial, shown, {
      entry: finish.entry,
      // 1回の操作で決まる手なので、一瞬だけ違反になる途中の状態は無い。
      violationSettled: true,
    });
    return shown.phase === "playing" && press !== null
      ? describeKotobaAteTutorialPress(press, described, answerRowSelected)
      : described;
  }

  const message = holding
    ? held.message
    : (hint?.message ?? describe(progress));

  function selectRow(rowIndex: number): void {
    setSelectedRowIndex(rowIndex);
    // 押す所が移った後に、前の所で濃くし直した印を流し直さない。
    setRecall(null);
  }

  function updateView(
    nextProgress: KotobaAteTutorialProgress,
    nextHeld: HeldView | null,
  ): void {
    latestRef.current = { progress: nextProgress, held: nextHeld };
    setProgress(nextProgress);
    setHeld(nextHeld);
  }

  function getLatestSituation() {
    const { progress: latest, held: latestHeld } = latestRef.current;
    const { step: latestStep } = getTutorialSituation(
      kotobaAteTutorial,
      latest,
    );
    return {
      latest,
      latestStep,
      // 次の手順の一言を見せる前の手を、その手順の手として受けない。
      awaitingStep: latestHeld?.progress === latest && latestStep !== null,
    };
  }

  function perform(action: KotobaAteTutorialAction): void {
    const { latest, latestStep, awaitingStep } = getLatestSituation();
    if (awaitingStep) {
      return;
    }
    const next = performTutorialAction(kotobaAteTutorial, latest, action);
    if (next === latest) {
      if (latestStep !== null) {
        setRecall((current) => ({
          id: (current?.id ?? 0) + 1,
          progress: latest,
        }));
      }
      return;
    }
    const moved = next.stepIndex !== latest.stepIndex;
    const lastMoveType = next.boardState.lastMove?.type;
    const submitted =
      lastMoveType === "submitted" || lastMoveType === "exhausted";
    updateView(
      next,
      moved || submitted ? { progress: next, shown: latest, message } : null,
    );
    if (action.type === "chooseSlot") {
      return;
    }
    const nextOperation = createOperation(
      next,
      latest.boardState.lastMove,
      nextOperationIdRef.current++,
    );
    setOperation(nextOperation);
    if (nextOperation?.type === "submitted") {
      setLatestSubmissionId(nextOperation.id);
    }
  }

  function placeKana(kana: string, source: KotobaAteKanaSource): void {
    for (const character of kana) {
      perform({ type: "kana", kana: character, source });
    }
  }

  const interactionDisabled = !playing || exhausted;
  const { draft } = boardState.puzzleState;
  const input = useKotobaAteInput({
    draft,
    knownKana: listKotobaAteCarriedKana(
      boardState.problem,
      boardState.puzzleState,
    ),
    draftReplaceable: isKotobaAteTutorialDraftReplaceable(boardState),
    replying: !reveal.settled,
    disabled: interactionDisabled,
    keyboardAreaRef,
    onStartInput: finishReveal,
    onPrepareForKana: () => perform({ type: "makeRoom" }),
    onPlaceKana: placeKana,
    onEraseKana: () => perform({ type: "erase" }),
    onChangeKanaForm: () => perform({ type: "changeForm" }),
    onSubmit: () => perform({ type: "submit" }),
    onSubmitUnfinished: () => perform({ type: "submitUnfinished" }),
  });

  function requestHint(): void {
    // 打ちかけの英字が残っていると、ヒントが示す「消す」と「決定」が、入れた文字に効かない。
    input.discardPending();
    setHintRequestedProgress(progress);
  }

  function pressSlot(index: number): void {
    const hinted = hint?.slotIndex === index;
    input.discardPending();
    finishReveal();
    perform({ type: "chooseSlot", index });
    if (hinted) {
      setHintRequestedProgress(latestRef.current.progress);
    }
  }

  const handleClearAnimationComplete = useCallback(() => {
    const { progress: latest, held: latestHeld } = latestRef.current;
    const completed = completeTutorial(latest);
    latestRef.current = { progress: completed, held: latestHeld };
    setProgress(completed);
  }, []);

  function restart(): void {
    input.discardPending();
    setHintRequestedProgress(null);
    setIdleProgress(null);
    setRecall(null);
    setOperation(null);
    setLatestSubmissionId(null);
    setSelectedRowIndex(0);
    updateView(startTutorial(kotobaAteTutorial), null);
  }

  function finishIntro(): void {
    updateView(finishTutorialIntro(latestRef.current.progress), null);
  }

  function handleRestart(): void {
    restart();
    finishIntro();
  }

  function handleClose(): void {
    restart();
    onClose();
  }

  function handleStartPlay(): void {
    restart();
    playStart?.onStart();
  }

  function renderKanaOverlay(rowIndex: number, kanaIndex: number): ReactNode {
    const { lastMove, puzzleState, moveCount } = boardState;
    const inputRowIndex = puzzleState.guesses.length;
    const acknowledged =
      (holding || boardState.pressIndex > 0) &&
      lastMove?.type === "typed" &&
      rowIndex === inputRowIndex &&
      kanaIndex === lastMove.kanaIndex;
    return (
      <>
        <TutorialSpotlight
          active={
            reasonPlaces.length > 0 &&
            (rowIndex === inputRowIndex ||
              reasonPlaces.some((place) =>
                isSamePlace(place, rowIndex, kanaIndex),
              ))
          }
          className="inset-0"
        />
        {acknowledged ? (
          <TutorialCue kind="acknowledgement" id={moveCount} ground="light" />
        ) : null}
        {rowIndex === inputRowIndex && kanaIndex === hint?.slotIndex ? (
          <span className="pointer-events-none absolute inset-0">
            <TutorialCue kind="mark" recallId={null} ground="light" />
          </span>
        ) : null}
      </>
    );
  }

  // 文字のキーは小さく、指が中の小さい文字と隣のキーを隠すので、輪郭だけにする。
  function renderCue({ type }: KotobaAteTutorialKey): ReactNode {
    if (type !== "kana") {
      return (
        <TutorialCue
          kind="pointer"
          placement="center"
          recallId={recallId}
          // 白い指の形が暗いキーの上でも分かるよう、縁を暗くする。
          ground="light"
        />
      );
    }
    // キーの中の小さい文字と、文字を囲む丸に枠を重ねないよう、キーの外側に描く。
    return (
      <span className="pointer-events-none absolute -inset-0.5 z-10">
        <TutorialCue kind="mark" recallId={recallId} ground="light" />
      </span>
    );
  }

  function renderBoard({
    scene,
    playing: scenePlaying,
    onSceneEnd,
  }: TutorialStageBoardIntro) {
    return (
      <TutorialCrossFadeIntroScene
        scene={scene}
        playing={scenePlaying}
        onSceneEnd={onSceneEnd}
      >
        {(showsGoal) => {
          const shownState = showsGoal ? goalBoardState : boardState;
          const showsKeyboard = !showsGoal && progress.phase !== "completed";
          return (
            <div
              ref={(element) => {
                keyboardAreaRef.current =
                  element?.closest<HTMLElement>('[role="dialog"]') ?? null;
              }}
              className={cn(
                "flex size-full justify-center gap-3",
                wide ? "items-center gap-8" : "flex-col items-center",
              )}
              style={{
                paddingBottom: showsKeyboard ? KEYBOARD_BOTTOM_ROOM : 0,
              }}
            >
              <KotobaAteClearAnimation
                active={!showsGoal && clearing}
                onComplete={handleClearAnimationComplete}
              >
                <div
                  className={cn(
                    "min-h-0 w-full max-w-md [container-type:size]",
                    wide ? "h-full" : "flex-1",
                  )}
                >
                  <KotobaAteBoard
                    // 手を離した所へ戻すときは、入っていた言葉が消えていく動きを流さない。
                    key={returnCount}
                    openedKana={listKotobaAteOpenedKana(shownState.problem)}
                    markedWords={listKotobaAteTutorialMarkedWords(shownState)}
                    reveal={showsGoal ? revealedKotobaAteWord : reveal}
                    draft={shownState.puzzleState.draft}
                    pendingRomaji={showsGoal ? "" : input.pendingRomaji}
                    interactionDisabled={
                      showsGoal ||
                      progress.phase === "solved" ||
                      progress.phase === "completed" ||
                      exhausted
                    }
                    operation={showsGoal ? null : operation}
                    notice={null}
                    clearedAnswerSpelling={
                      !showsGoal && (clearing || progress.phase === "completed")
                        ? KOTOBA_ATE_TUTORIAL_ANSWER_SPELLING
                        : null
                    }
                    onPressSlot={pressSlot}
                    onPressUnlocatedKana={input.pressUnlocatedKana}
                    figure={{
                      rowCapacity: TUTORIAL_ROW_CAPACITY,
                      reservedRowCount: showsGoal
                        ? goalBoardState.puzzleState.guesses.length
                        : undefined,
                      status: showsGoal ? "guesses-left" : "unseen",
                      spotlighting: !showsGoal && reasonPlaces.length > 0,
                      renderKanaOverlay: showsGoal
                        ? undefined
                        : renderKanaOverlay,
                    }}
                  />
                </div>
                {showsKeyboard ? (
                  <div
                    className="w-full max-w-md shrink-0"
                    style={wide ? { width: TABLE_WIDTH } : undefined}
                  >
                    <KotobaAteKeyboard
                      kanaMarks={kanaMarks}
                      changeableKana={getChangeableKotobaAteKana(draft)}
                      rowSelection={{
                        selectedRowIndex,
                        onSelectRow: selectRow,
                      }}
                      erasable={input.erasable}
                      guessesLeft={KOTOBA_ATE_GUESS_LIMIT - markedWords.length}
                      complete={input.complete && reveal.settled}
                      interactionDisabled={interactionDisabled}
                      ended={false}
                      cleared={clearing}
                      onPressKana={input.pressKana}
                      onChangeForm={input.changeForm}
                      onErase={input.erase}
                      onSubmit={input.submit}
                      onReplay={ignoreEndedKey}
                      onStartNewProblem={ignoreEndedKey}
                      figure={{
                        columns: allColumns,
                        actions: ["changeForm", "erase", "submit"],
                        hint: keyCue && {
                          ...keyCue,
                          content: renderCue(keyCue.key),
                        },
                        size: wide ? tableKeySize : undefined,
                        idleActions:
                          step === null ? [] : ["changeForm", "erase"],
                      }}
                    />
                  </div>
                ) : null}
              </KotobaAteClearAnimation>
            </div>
          );
        }}
      </TutorialCrossFadeIntroScene>
    );
  }

  const finished =
    shownProgress.phase === "solved" || shownProgress.phase === "completed";
  return (
    <TutorialOverlay
      presentation="stage"
      open={open}
      title={KOTOBA_ATE_DISPLAY_NAME}
      pictogram={kotobaAtePictogram}
      background={<KotobaAteGround />}
      groundDesign={kotobaAteGroundDesign}
      intro={kotobaAteTutorial.intro}
      recap={kotobaAteTutorial.rules.map((rule) => rule.label)}
      message={message}
      phase={shownProgress.phase}
      spotlighting={reasonPlaces.length > 0}
      progress={
        finished
          ? 1
          : shownProgress.stepIndex / KOTOBA_ATE_TUTORIAL_PROGRESS_STEP_COUNT
      }
      progressStepCount={KOTOBA_ATE_TUTORIAL_PROGRESS_STEP_COUNT}
      finish={finish}
      renderBoard={renderBoard}
      onIntroEnd={finishIntro}
      onRestart={handleRestart}
      renderHowToPlayDialog={(control) => (
        <KotobaAteHowToPlayDialog {...control} />
      )}
      hintPlacement="screen-bottom"
      onRequestHint={hintRequestable && hint === null ? requestHint : null}
      onClose={handleClose}
    />
  );
}

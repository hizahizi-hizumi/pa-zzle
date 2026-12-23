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
import pictogramSvg from "@/games/kotoba-ate/assets/pictogram.svg?raw";
import { KOTOBA_ATE_DISPLAY_NAME } from "@/games/kotoba-ate/display-name";
import { everyWord } from "@/games/kotoba-ate/play/draft-input";
import type { KotobaAteOperation } from "@/games/kotoba-ate/play/kotoba-ate-play-state";
import { useKotobaAteDictionary } from "@/games/kotoba-ate/play/use-kotoba-ate-dictionary";
import {
  findKotobaAteDraftRejection,
  KOTOBA_ATE_GUESS_LIMIT,
} from "@/games/kotoba-ate/puzzle/rules";
import { KOTOBA_ATE_WORD_LENGTH } from "@/games/kotoba-ate/puzzle/word";
import {
  describeKotobaAteTutorialFreePlay,
  describeKotobaAteTutorialRow,
  findKotobaAteTutorialHint,
  isKotobaAteTutorialDraftReplaceable,
  KOTOBA_ATE_TUTORIAL_ANSWER_SPELLING,
  KOTOBA_ATE_TUTORIAL_PROGRESS_STEP_COUNT,
  type KotobaAteTutorialAction,
  type KotobaAteTutorialBoardState,
  type KotobaAteTutorialFlap,
  type KotobaAteTutorialKey,
  type KotobaAteTutorialMove,
  type KotobaAteTutorialRuleId,
  kotobaAteTutorial,
  listKotobaAteTutorialMarkedWords,
} from "@/games/kotoba-ate/tutorial/tutorial";
import {
  BOARD_FRAME_WIDTH,
  FLAP_ASPECT_RATIO,
  getBoardFrameHeight,
} from "@/games/kotoba-ate/ui/board/board-frame";
import { REVEAL_SETTLED_MS } from "@/games/kotoba-ate/ui/board/board-timing";
import { KotobaAteClearAnimation } from "@/games/kotoba-ate/ui/board/clear/KotobaAteClearAnimation";
import { KotobaAteBoard } from "@/games/kotoba-ate/ui/board/KotobaAteBoard";
import { useRevealedKanaMarks } from "@/games/kotoba-ate/ui/board/use-revealed-kana-marks";
import { KotobaAteGround } from "@/games/kotoba-ate/ui/KotobaAteGround";
import { KotobaAteHowToPlayDialog } from "@/games/kotoba-ate/ui/KotobaAteHowToPlayDialog";
import { KotobaAteKeyboard } from "@/games/kotoba-ate/ui/keyboard/KotobaAteKeyboard";
import {
  findKotobaAteRowIndex,
  kotobaAteKeyColumns,
} from "@/games/kotoba-ate/ui/keyboard/key-layout";
import { useKotobaAteInput } from "@/games/kotoba-ate/ui/keyboard/use-kotoba-ate-input";
import { useWideScreen } from "@/games/kotoba-ate/ui/keyboard/use-wide-screen";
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

const SHOWN_ROW_COUNT = 4;
const TYPED_HOLD_MS = 600;
const SUBMITTED_HOLD_MS = REVEAL_SETTLED_MS + 900;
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

const ROW_PICKER_HEIGHT = "10.125rem";
const TABLE_WIDTH = "28rem";
const TABLE_ACTION_HEIGHT = "clamp(2.25rem, 10cqh, 3.25rem)";

const tableKeySize = {
  keyHeight: `clamp(1.75rem, calc((100cqh - ${TABLE_ACTION_HEIGHT} - ${KEYBOARD_BOTTOM_ROOM} - 2.75rem) / 5), 3.25rem)`,
  actionHeight: TABLE_ACTION_HEIGHT,
  keyText: "1.375rem",
};

/** 盤面とキーを、スクロールせずに1つの画面に収める高さ。広い画面では、キーは盤面の横に並ぶ。 */
function getFlapHeight(wide: boolean, showsKeyboard: boolean): string {
  const maxHeight = wide ? "5.25rem" : "3.25rem";
  const keyboardRoom = !showsKeyboard
    ? "0px"
    : wide
      ? KEYBOARD_BOTTOM_ROOM
      : `${ROW_PICKER_HEIGHT} + 0.75rem + ${KEYBOARD_BOTTOM_ROOM}`;
  const keyboardWidth = showsKeyboard && wide ? `${TABLE_WIDTH} + 4rem` : "0px";
  return `min(${maxHeight}, calc((100cqh - (${keyboardRoom}) - ${getBoardFrameHeight(SHOWN_ROW_COUNT, false)}) / ${SHOWN_ROW_COUNT}), calc((100cqw - (${keyboardWidth}) - ${BOARD_FRAME_WIDTH}) / ${KOTOBA_ATE_WORD_LENGTH * FLAP_ASPECT_RATIO}))`;
}

function createOperation(
  { boardState }: KotobaAteTutorialProgress,
  previousMove: KotobaAteTutorialMove | null,
  id: number,
): KotobaAteOperation | null {
  const { lastMove } = boardState;
  switch (lastMove?.type) {
    case "typed":
    case "changed":
      return { id, type: lastMove.type };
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

function getHoldMs({ boardState }: KotobaAteTutorialProgress): number {
  switch (boardState.lastMove?.type) {
    case "typed":
      return TYPED_HOLD_MS;
    case "submitted":
      return SUBMITTED_HOLD_MS;
    case "exhausted":
      return REVEAL_SETTLED_MS;
    default:
      return 0;
  }
}

function getFirstRowIndex({
  puzzleState: { guesses },
}: KotobaAteTutorialBoardState): number {
  const inputRowIndex = Math.min(guesses.length + 1, KOTOBA_ATE_GUESS_LIMIT);
  return Math.max(0, inputRowIndex + 1 - SHOWN_ROW_COUNT);
}

const dictionaryMessages = {
  waiting: {
    headline: "辞書を読み込んでいます",
    detail: "読み込めたら言葉に色が付きます",
  },
  failed: {
    headline: "辞書を読めませんでした",
    detail: "もう一度「決定」を押します",
  },
} as const satisfies Record<string, TutorialMessage>;

function ignoreEndedKey() {}

function isSameFlap(
  { rowIndex, kanaIndex }: KotobaAteTutorialFlap,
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
  const [waitingForDictionary, setWaitingForDictionary] = useState(false);
  const [dictionaryFailedProgress, setDictionaryFailedProgress] =
    useState<KotobaAteTutorialProgress | null>(null);
  const [returnCount, setReturnCount] = useState(0);
  // `id` は、もう一度始めても本番の効果音が同じ知らせとみなさないよう、開いている間ずっと増やす。
  const nextOperationIdRef = useRef(1);
  const [selectedRowIndex, setSelectedRowIndex] = useState(0);
  const wide = useWideScreen();
  const dictionary = useKotobaAteDictionary();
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
  const playing = progress.phase === "playing";
  const exhausted = boardState.lastMove?.type === "exhausted";
  const searching = playing && step !== null && step.cuedKeys.length === 0;
  const hintRequestable = playing && step === null && !holding && !exhausted;
  const hint =
    hintRequestable && hintRequestedProgress === progress
      ? findKotobaAteTutorialHint(boardState)
      : null;
  const recallId = recall?.progress === progress ? recall.id : null;
  const answerRowSelected =
    wide ||
    step?.answer.type !== "kana" ||
    findKotobaAteRowIndex(step.answer.kana) === selectedRowIndex;
  const keyCue = findKeyCue();
  const firstRowIndex = getFirstRowIndex(boardState);
  const reasonFlaps =
    !playing || holding
      ? []
      : (step?.reasonFlaps ?? hint?.reasonFlaps ?? []).filter(
          ({ rowIndex }) => rowIndex >= firstRowIndex,
        );
  const markedWords = listKotobaAteTutorialMarkedWords(boardState);
  const { reveal, kanaMarks } = useRevealedKanaMarks(
    markedWords,
    latestSubmissionId,
  );

  useKotobaAteSoundEffects(operation, gameProgressByPhase[progress.phase]);

  function findKeyCue(): {
    key: KotobaAteTutorialKey;
    choices?: readonly KotobaAteTutorialKey[];
  } | null {
    if (!playing || holding) {
      return null;
    }
    if (step === null) {
      return hint?.key ? { key: hint.key } : null;
    }
    if (searching) {
      return idleProgress === progress ? { key: step.answer } : null;
    }
    return { key: step.answer, choices: step.cuedKeys };
  }

  useEffect(() => {
    if (!open) {
      return;
    }
    // 読めなければ、決定した時にもう一度読み込む。
    dictionary.load().catch(function ignoreUntilSubmitted() {});
  }, [open, dictionary]);

  useEffect(() => {
    if (held === null) {
      return;
    }
    const timer = window.setTimeout(() => {
      latestRef.current = { ...latestRef.current, held: null };
      setHeld(null);
    }, getHoldMs(held.progress));
    return () => window.clearTimeout(timer);
  }, [held]);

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
    return shown.phase === "playing" && step !== null && !answerRowSelected
      ? describeKotobaAteTutorialRow(step, described)
      : described;
  }
  function getMessage(): TutorialMessage {
    if (waitingForDictionary) {
      return dictionaryMessages.waiting;
    }
    if (dictionaryFailedProgress === progress) {
      return dictionaryMessages.failed;
    }
    return holding ? held.message : (hint?.message ?? describe(progress));
  }
  const message = getMessage();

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

  function appendKana(kana: string): void {
    perform({ type: "kana", kana });
  }

  function submit(): void {
    const { latest, latestStep, awaitingStep } = getLatestSituation();
    const { problem, puzzleState } = latest.boardState;
    // 今の手順の手でない「決定」と、文字が足りない言葉や入れ直しは、辞書を待たずに返す。
    const needsDictionary =
      !awaitingStep &&
      (latestStep === null || latestStep.answer.type === "submit") &&
      findKotobaAteDraftRejection(problem, puzzleState, everyWord) === null;
    const loadedWords = dictionary.getLoaded();
    if (loadedWords !== null || !needsDictionary) {
      perform({
        type: "submit",
        acceptedWords: loadedWords ?? everyWord,
      });
      return;
    }
    setWaitingForDictionary(true);
    setDictionaryFailedProgress(null);
    dictionary
      .load()
      .then(
        (acceptedWords) => perform({ type: "submit", acceptedWords }),
        function tellFailure() {
          setDictionaryFailedProgress(latest);
        },
      )
      .finally(() => setWaitingForDictionary(false));
  }

  const interactionDisabled = !playing || waitingForDictionary || exhausted;
  const input = useKotobaAteInput({
    draft: boardState.puzzleState.draft,
    draftReplaceable: isKotobaAteTutorialDraftReplaceable(boardState),
    disabled: interactionDisabled,
    keyboardAreaRef,
    onPrepareForKana: () => perform({ type: "makeRoom" }),
    onAppendKana: appendKana,
    onEraseKana: () => perform({ type: "erase" }),
    onChangeLastKanaForm: () => perform({ type: "changeForm" }),
    onSubmit: submit,
  });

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
    setDictionaryFailedProgress(null);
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

  function renderFlapOverlay(rowIndex: number, kanaIndex: number): ReactNode {
    const { lastMove, puzzleState, moveCount } = boardState;
    const inputRowIndex = puzzleState.guesses.length + 1;
    const acknowledged =
      holding &&
      lastMove?.type === "typed" &&
      rowIndex === inputRowIndex &&
      kanaIndex === lastMove.kanaIndex;
    return (
      <>
        <TutorialSpotlight
          active={
            reasonFlaps.length > 0 &&
            (rowIndex === inputRowIndex ||
              reasonFlaps.some((flap) => isSameFlap(flap, rowIndex, kanaIndex)))
          }
          className="inset-0 rounded-[3px]"
        />
        {acknowledged ? (
          <TutorialCue kind="acknowledgement" id={moveCount} ground="dark" />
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
          // 白い指の形が暗いキーの上でも分かるよう、どの地でも縁を暗くする。
          ground="light"
        />
      );
    }
    // キーの中の小さい文字と色の丸に枠を重ねないよう、キーの外側に描く。
    return (
      <span className="pointer-events-none absolute -inset-0.5 z-10 rounded-[6px]">
        <TutorialCue
          kind="mark"
          recallId={recallId}
          ground={wide ? "dark" : "light"}
        />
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
              className="flex size-full items-end justify-center"
              style={{
                paddingBottom: showsKeyboard ? KEYBOARD_BOTTOM_ROOM : 0,
              }}
            >
              <div
                className={cn(
                  "flex w-full items-center justify-center",
                  !wide
                    ? "flex-col gap-3"
                    : showsKeyboard &&
                        "w-fit gap-3 rounded-md bg-[#17191c] pr-6",
                )}
              >
                <KotobaAteClearAnimation
                  active={!showsGoal && progress.phase === "solved"}
                  startDelayMs={REVEAL_SETTLED_MS}
                  onComplete={handleClearAnimationComplete}
                >
                  <KotobaAteBoard
                    // 手を離した所へ戻すときは、入っていた言葉が消えていく動きを流さない。
                    key={returnCount}
                    markedWords={listKotobaAteTutorialMarkedWords(shownState)}
                    latestWordRevealed={showsGoal || reveal.settled}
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
                      // 振り返るときは、答えまでの色が見えるよう、表記を重ねない。
                      !showsGoal && progress.phase === "solved"
                        ? KOTOBA_ATE_TUTORIAL_ANSWER_SPELLING
                        : null
                    }
                    figure={{
                      firstRowIndex: getFirstRowIndex(shownState),
                      rowCount: SHOWN_ROW_COUNT,
                      flapHeight: getFlapHeight(wide, showsKeyboard),
                      showsNotice: false,
                      spotlighting: !showsGoal && reasonFlaps.length > 0,
                      renderFlapOverlay: showsGoal
                        ? undefined
                        : renderFlapOverlay,
                    }}
                  />
                </KotobaAteClearAnimation>
                {showsKeyboard ? (
                  <div
                    className="w-full max-w-md"
                    style={wide ? { width: TABLE_WIDTH } : undefined}
                  >
                    <KotobaAteKeyboard
                      kanaMarks={kanaMarks}
                      draft={boardState.puzzleState.draft}
                      rowSelection={{
                        selectedRowIndex,
                        onSelectRow: selectRow,
                      }}
                      erasable={input.erasable}
                      complete={input.complete}
                      interactionDisabled={interactionDisabled}
                      ended={false}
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
              </div>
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
      pictogramSvg={pictogramSvg}
      background={<KotobaAteGround />}
      intro={kotobaAteTutorial.intro}
      recap={kotobaAteTutorial.rules.map((rule) => rule.label)}
      message={message}
      phase={shownProgress.phase}
      spotlighting={reasonFlaps.length > 0}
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
      onRequestHint={
        hintRequestable && hint === null
          ? () => setHintRequestedProgress(progress)
          : null
      }
      onClose={handleClose}
    />
  );
}

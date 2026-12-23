import {
  type CSSProperties,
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
import pictogramSvg from "@/games/kotoba-ate/assets/pictogram.svg?raw";
import { KOTOBA_ATE_DISPLAY_NAME } from "@/games/kotoba-ate/display-name";
import type { KotobaAteOperation } from "@/games/kotoba-ate/play/kotoba-ate-play-state";
import { loadKotobaAteAcceptedWords } from "@/games/kotoba-ate/problem/accepted-words-loader";
import { KOTOBA_ATE_GUESS_LIMIT } from "@/games/kotoba-ate/puzzle/rules";
import type { KotobaAteAcceptedWords } from "@/games/kotoba-ate/puzzle/word";
import {
  describeKotobaAteTutorialFreePlay,
  findKotobaAteTutorialHint,
  isKotobaAteTutorialDraftReplaceable,
  KOTOBA_ATE_TUTORIAL_ANSWER_SPELLING,
  KOTOBA_ATE_TUTORIAL_PROGRESS_STEP_COUNT,
  type KotobaAteTutorialAction,
  type KotobaAteTutorialBoardState,
  type KotobaAteTutorialFlap,
  type KotobaAteTutorialKey,
  type KotobaAteTutorialRuleId,
  kotobaAteTutorial,
  listKotobaAteTutorialMarkedWords,
} from "@/games/kotoba-ate/tutorial/tutorial";
import { REVEAL_SETTLED_MS } from "@/games/kotoba-ate/ui/board/board-timing";
import { KotobaAteClearAnimation } from "@/games/kotoba-ate/ui/board/clear/KotobaAteClearAnimation";
import { KotobaAteBoard } from "@/games/kotoba-ate/ui/board/KotobaAteBoard";
import { useRevealedKanaMarks } from "@/games/kotoba-ate/ui/board/use-revealed-kana-marks";
import { KotobaAteGround } from "@/games/kotoba-ate/ui/KotobaAteGround";
import { KotobaAteHowToPlayDialog } from "@/games/kotoba-ate/ui/KotobaAteHowToPlayDialog";
import { KotobaAteKeyboard } from "@/games/kotoba-ate/ui/keyboard/KotobaAteKeyboard";
import { kotobaAteKeyColumns } from "@/games/kotoba-ate/ui/keyboard/key-layout";
import { useKotobaAteInput } from "@/games/kotoba-ate/ui/keyboard/use-kotoba-ate-input";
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

// 盤面とキーを、スクロールせずに1つの画面に収める。キーの高さは、背の低い端末のプレイ画面と同じ高さまで縮める。
const stageStyle = {
  "--tutorial-key-height": "clamp(2rem, 9cqh, 2.5rem)",
  "--tutorial-action-height": "clamp(2.25rem, 10cqh, 2.75rem)",
  "--tutorial-keyboard-height":
    "calc(5 * var(--tutorial-key-height) + 4 * 0.25rem + 0.5rem + var(--tutorial-action-height))",
} as CSSProperties;

const keyboardSize = {
  keyHeight: "var(--tutorial-key-height)",
  actionHeight: "var(--tutorial-action-height)",
};

/** 下のキーを指す指が一言に重ならないよう、キーの下に空ける高さ。 */
const KEYBOARD_BOTTOM_ROOM = "0.5rem";

/** 盤面のうち、板のほかが取る高さ（上下の余白とすき間）。 */
const BOARD_FRAME_HEIGHT = "1.5rem";

function getFlapHeight(showsKeyboard: boolean): string {
  const keyboardRoom = showsKeyboard
    ? `var(--tutorial-keyboard-height) + 0.75rem + ${KEYBOARD_BOTTOM_ROOM}`
    : "0px";
  return `min(3.25rem, calc((100cqh - (${keyboardRoom}) - ${BOARD_FRAME_HEIGHT}) / ${SHOWN_ROW_COUNT}))`;
}

function createOperation(
  { boardState }: KotobaAteTutorialProgress,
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
        changesNotice: true,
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
  const acceptedWordsRef = useRef<KotobaAteAcceptedWords | null>(null);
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
  const cuedKeys = listCuedKeys();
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

  function listCuedKeys(): readonly KotobaAteTutorialKey[] {
    if (!playing || holding) {
      return [];
    }
    if (step === null) {
      return hint?.key ? [hint.key] : [];
    }
    return searching && idleProgress === progress
      ? [step.answer]
      : step.cuedKeys;
  }

  useEffect(() => {
    if (!open) {
      return;
    }
    loadKotobaAteAcceptedWords().then(
      (acceptedWords) => {
        acceptedWordsRef.current = acceptedWords;
      },
      // 決定した時に、もう一度読み込む。
      function ignoreUntilSubmitted() {},
    );
  }, [open]);

  useEffect(() => {
    if (held === null) {
      return;
    }
    const timer = window.setTimeout(
      () => setHeld(null),
      getHoldMs(held.progress),
    );
    return () => window.clearTimeout(timer);
  }, [held]);

  useEffect(() => {
    if (!open || !searching || holding) {
      return;
    }
    const timer = window.setTimeout(
      () => setIdleProgress(progress),
      SEARCH_IDLE_MS,
    );
    return () => window.clearTimeout(timer);
  }, [open, searching, holding, progress]);

  useEffect(() => {
    if (!open || !exhausted || holding) {
      return;
    }
    const timer = window.setTimeout(() => {
      setProgress(
        performTutorialAction(kotobaAteTutorial, progress, {
          type: "returnToHandOff",
        }),
      );
      setOperation(null);
      setLatestSubmissionId(null);
      setReturnCount((current) => current + 1);
    }, EXHAUSTED_READ_MS);
    return () => window.clearTimeout(timer);
  }, [open, exhausted, holding, progress]);

  function describe(shown: KotobaAteTutorialProgress): TutorialMessage {
    if (shown.phase === "playing" && step === null && !shown.violated) {
      return describeKotobaAteTutorialFreePlay(shown.boardState);
    }
    return getTutorialMessage(kotobaAteTutorial, shown, {
      entry: finish.entry,
      // 1回の操作で決まる手なので、一瞬だけ違反になる途中の状態は無い。
      violationSettled: true,
    });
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

  function perform(action: KotobaAteTutorialAction): void {
    // 次の手順の一言を見せる前の手を、その手順の手として受けない。
    if (holding && step !== null) {
      return;
    }
    const next = performTutorialAction(kotobaAteTutorial, progress, action);
    if (next === progress) {
      if (step !== null) {
        setRecall((current) => ({ id: (current?.id ?? 0) + 1, progress }));
      }
      return;
    }
    setProgress(next);
    const moved = next.stepIndex !== progress.stepIndex;
    const lastMoveType = next.boardState.lastMove?.type;
    const submitted =
      lastMoveType === "submitted" || lastMoveType === "exhausted";
    setHeld(
      moved || submitted ? { progress: next, shown: progress, message } : null,
    );
    const nextOperation = createOperation(next, nextOperationIdRef.current++);
    setOperation(nextOperation);
    if (nextOperation?.type === "submitted") {
      setLatestSubmissionId(nextOperation.id);
    }
  }

  function appendKana(kana: string): void {
    perform({ type: "kana", kana });
  }

  function submit(): void {
    const acceptedWords = acceptedWordsRef.current;
    if (acceptedWords !== null) {
      perform({ type: "submit", acceptedWords });
      return;
    }
    setWaitingForDictionary(true);
    setDictionaryFailedProgress(null);
    loadKotobaAteAcceptedWords()
      .then(
        (loadedWords) => {
          acceptedWordsRef.current = loadedWords;
          perform({ type: "submit", acceptedWords: loadedWords });
        },
        function tellFailure() {
          setDictionaryFailedProgress(progress);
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
    setProgress(completeTutorial);
  }, []);

  function restart(): void {
    input.discardPending();
    setHeld(null);
    setHintRequestedProgress(null);
    setIdleProgress(null);
    setRecall(null);
    setOperation(null);
    setLatestSubmissionId(null);
    setDictionaryFailedProgress(null);
    setProgress(startTutorial(kotobaAteTutorial));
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

  // 印を付けた中から選ばせるときは、押すしぐさの指を出さない。
  const cue = (
    <TutorialCue
      kind={cuedKeys.length === 1 ? "pointer" : "mark"}
      placement="center"
      recallId={recallId}
      ground="light"
    />
  );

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
              className="flex size-full flex-col items-center justify-end gap-3"
              style={stageStyle}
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
                    flapHeight: getFlapHeight(showsKeyboard),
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
                  style={{ paddingBottom: KEYBOARD_BOTTOM_ROOM }}
                >
                  <KotobaAteKeyboard
                    kanaMarks={kanaMarks}
                    draft={boardState.puzzleState.draft}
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
                      hints: cuedKeys.map((key) => ({ key, content: cue })),
                      size: keyboardSize,
                      idleActions: step === null ? [] : ["changeForm", "erase"],
                    }}
                  />
                </div>
              ) : null}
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
      onIntroEnd={() => setProgress(finishTutorialIntro)}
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

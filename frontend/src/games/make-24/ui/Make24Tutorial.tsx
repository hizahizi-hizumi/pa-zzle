import {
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
import pictogramSvg from "@/games/make-24/assets/pictogram.svg?raw";
import { MAKE_24_DISPLAY_NAME } from "@/games/make-24/display-name";
import { selectUndoneMake24Card } from "@/games/make-24/play/press";
import { make24Operators } from "@/games/make-24/puzzle/operator";
import { isLastMake24CardLeft } from "@/games/make-24/puzzle/rules";
import type {
  Make24Combination,
  Make24CombinationResult,
} from "@/games/make-24/puzzle/transitions";
import {
  canUndoMake24Tutorial,
  describeMake24TutorialHint,
  findMake24TutorialHint,
  getMake24TutorialProgressRatio,
  MAKE_24_TUTORIAL_PROGRESS_STEP_COUNT,
  type Make24TutorialBoardState,
  type Make24TutorialRuleId,
  make24Tutorial,
  make24TutorialRecap,
  mustUndoMake24Tutorial,
} from "@/games/make-24/tutorial/tutorial";
import { MAKE_24_BOARD_HEIGHT } from "@/games/make-24/ui/board/board-geometry";
import { CLEAR_GOLD_START_MS } from "@/games/make-24/ui/board/clear/clear-timing";
import { Make24ClearAnimation } from "@/games/make-24/ui/board/clear/Make24ClearAnimation";
import { KeyTargetOverlay } from "@/games/make-24/ui/board/KeyTargetOverlay";
import type { Make24KeyTarget } from "@/games/make-24/ui/board/keyboard-input";
import { Make24Board } from "@/games/make-24/ui/board/Make24Board";
import { Make24UndoPad } from "@/games/make-24/ui/board/Make24UndoPad";
import { findMake24NextTarget } from "@/games/make-24/ui/board/next-target";
import { useMake24BoardInput } from "@/games/make-24/ui/board/use-make-24-board-input";
import type { Make24KeyboardShortcuts } from "@/games/make-24/ui/board/use-make-24-keyboard";
import { Make24Ground } from "@/games/make-24/ui/Make24Ground";
import { Make24HowToPlayDialog } from "@/games/make-24/ui/Make24HowToPlayDialog";
import { useMake24SoundEffects } from "@/games/make-24/ui/use-make-24-sound-effects";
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
import { prefersReducedMotion } from "@/lib/motion";

/** 盤面の右に置く「待った」と、盤面との間（px）。下に置くと、記号が指で押しにくい大きさまで縮む。 */
const UNDO_COLUMN_WIDTH_PX = 56;
/** 記号を指す指が、下の一言に重ならないための余白（px）。 */
const POINTER_ROOM_PX = 8;

/** できた数を読んでから、次の一言と印へ替える。 */
const RESULT_HOLD_MS = 900;
const UNDONE_HOLD_MS = 500;
/** 押す所を探させる手順で、手が止まったとみなして次に押す所を示すまでの時間。 */
const SEARCH_IDLE_CUE_DELAY_MS = 8000;

type Make24TutorialProgress = TutorialProgress<
  Make24TutorialRuleId,
  Make24TutorialBoardState
>;

/** 示し始めた盤面と、示す手。24へ届く手が無ければ `null` にして「待った」を示す。 */
type Make24TutorialHint = {
  progress: Make24TutorialProgress;
  combination: Make24Combination | null;
};

type Make24TutorialProps = {
  open: boolean;
  playStart?: TutorialPlayStart;
  initialProgress?: Make24TutorialProgress;
  onClose: () => void;
};

const soundProgressByPhase = {
  intro: "playing",
  playing: "playing",
  solved: "clearing",
  completed: "result",
} as const satisfies Record<TutorialPhase, GameProgress>;

/** `Make24CardButton` が選んだ札を浮かせる動きと揃え、できた札の縁に合図の輪郭を重ねる。 */
const liftedCardClassName =
  "absolute inset-0 rounded-[inherit] -translate-y-[1.6cqw] scale-[1.03]";

const goalCards = make24Tutorial.goal().cards;

function isSameTarget(left: Make24KeyTarget, right: Make24KeyTarget): boolean {
  return left.kind === right.kind && left.index === right.index;
}

export function Make24Tutorial({
  open,
  playStart,
  initialProgress,
  onClose,
}: Make24TutorialProps) {
  const [progress, setProgress] = useState<Make24TutorialProgress>(
    () => initialProgress ?? startTutorial(make24Tutorial),
  );
  const [resultHold, setResultHold] = useState<{
    before: Make24TutorialProgress;
    durationMs: number;
    acknowledgedCardIndex: number | null;
  } | null>(null);
  const [requestedHint, setRequestedHint] = useState<Make24TutorialHint | null>(
    null,
  );
  const keyboardAreaRef = useRef<HTMLElement>(null);
  const [recallId, setRecallId] = useState<number | null>(null);
  const { boardState, phase } = progress;
  const playing = phase === "playing";
  const solved = phase === "solved" || phase === "completed";
  const situation = getTutorialSituation(make24Tutorial, progress);
  const { step } = situation;
  const canUndo = playing && canUndoMake24Tutorial(situation, boardState);
  const mustUndo = playing && mustUndoMake24Tutorial(situation, boardState);
  const holding = resultHold !== null;
  const shownProgress = resultHold?.before ?? progress;

  useEffect(() => {
    if (!open || resultHold === null) {
      return;
    }
    const timer = window.setTimeout(
      () => setResultHold(null),
      resultHold.durationMs,
    );
    return () => window.clearTimeout(timer);
  }, [open, resultHold]);

  const handleClearAnimationComplete = useCallback(() => {
    setResultHold(null);
    setProgress(completeTutorial);
  }, []);

  function combine(combination: Make24Combination): Make24CombinationResult {
    const next = performTutorialAction(make24Tutorial, progress, {
      type: "combine",
      combination,
    });
    if (next === progress) {
      return { status: "ignored" };
    }
    setProgress(next);
    setResultHold({
      before: { ...progress, violated: false },
      durationMs:
        next.phase !== "solved"
          ? RESULT_HOLD_MS
          : prefersReducedMotion()
            ? 0
            : CLEAR_GOLD_START_MS,
      acknowledgedCardIndex:
        next.stepIndex === progress.stepIndex ? null : combination.secondIndex,
    });
    return { status: "combined", cards: next.boardState.cards };
  }

  const input = useMake24BoardInput(boardState.cards, combine);
  const { selection } = input;
  const guidedTarget =
    playing && step?.kind === "combine"
      ? findMake24NextTarget(step.combination, selection)
      : null;
  const hint =
    playing && !mustUndo && requestedHint?.progress === progress
      ? requestedHint
      : null;
  const pointedTarget =
    guidedTarget ??
    (hint?.combination
      ? findMake24NextTarget(hint.combination, selection)
      : null);
  const undoPointed =
    !holding && (mustUndo || (hint !== null && hint.combination === null));
  const searching = playing && step?.kind === "search" && !mustUndo;

  function showHint(): void {
    const combination = findMake24TutorialHint(
      situation,
      boardState,
      selection?.cardIndex ?? null,
    );
    // 示す手と違う数と記号を選んだままだと続きを押せないので、選び直す所から示す。
    if (combination && findMake24NextTarget(combination, selection) === null) {
      input.clearSelection();
    }
    setRequestedHint({ progress, combination });
  }

  const showIdleHint = useEffectEvent(showHint);

  // 選びが変わったら、手が止まっていないとみなして待ち直す。
  // biome-ignore lint/correctness/useExhaustiveDependencies: progress と selection は待ち直すきっかけにだけ使う
  useEffect(() => {
    if (!open || !searching || holding || hint) {
      return;
    }
    const timer = window.setTimeout(showIdleHint, SEARCH_IDLE_CUE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [open, searching, holding, hint, progress, selection]);

  const handleEscape = useEffectEvent((event: KeyboardEvent) => {
    const { target } = event;
    if (
      event.key === "Escape" &&
      (target === document.body ||
        (target instanceof Node && keyboardAreaRef.current?.contains(target)))
    ) {
      event.stopPropagation();
    }
  });

  // Esc はチュートリアルを閉じる操作でもあるので、何か選んでいる間は選びを外すだけにする。
  // 閉じる操作は document で受けられるので、それより先に window で受ける。
  const selecting = playing && selection !== null;
  useEffect(() => {
    if (!open || !selecting) {
      return;
    }
    window.addEventListener("keydown", handleEscape, { capture: true });
    return () =>
      window.removeEventListener("keydown", handleEscape, { capture: true });
  }, [open, selecting]);

  useMake24SoundEffects(input.operation, soundProgressByPhase[phase]);

  /** 押す所が決まっている間は、ほかの所を押しても選びを変えず、印を濃くし直す。 */
  function press(target: Make24KeyTarget, apply: () => void): void {
    if (mustUndo || (guidedTarget && !isSameTarget(guidedTarget, target))) {
      setRecallId((current) => (current ?? -1) + 1);
      if (isLastMake24CardLeft(boardState.cards)) {
        apply();
      }
      return;
    }
    setRecallId(null);
    if (pointedTarget && !isSameTarget(pointedTarget, target)) {
      setRequestedHint(null);
    }
    apply();
  }

  function undo(): void {
    const next = performTutorialAction(make24Tutorial, progress, {
      type: "undo",
    });
    if (next === progress) {
      return;
    }
    input.reset(
      selectUndoneMake24Card(boardState.cards, next.boardState.cards),
    );
    setRecallId(null);
    setResultHold(
      next.stepIndex === progress.stepIndex
        ? null
        : {
            before: progress,
            durationMs: UNDONE_HOLD_MS,
            acknowledgedCardIndex: null,
          },
    );
    setProgress(next);
  }

  // 計算で札が無くなると、フォーカスは盤面の外の、チュートリアルの画面そのものへ移る。そこでもキーを受ける。
  const keyboardShortcuts: Make24KeyboardShortcuts = {
    areaRef: keyboardAreaRef,
    onClearSelection: input.clearSelection,
    onUndo: undo,
  };

  function restart(): void {
    input.reset();
    setRequestedHint(null);
    setRecallId(null);
    setResultHold(null);
    setProgress(startTutorial(make24Tutorial));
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

  function renderCues() {
    if (!playing) {
      return null;
    }
    const cardCount = boardState.cards.length;
    if (holding) {
      const { acknowledgedCardIndex } = resultHold;
      return (
        acknowledgedCardIndex !== null && (
          <KeyTargetOverlay
            target={{ kind: "card", index: acknowledgedCardIndex }}
            cardCount={cardCount}
          >
            <div className={liftedCardClassName}>
              <TutorialCue
                kind="acknowledgement"
                id={input.operation?.id ?? 0}
                ground="dark"
              />
            </div>
          </KeyTargetOverlay>
        )
      );
    }
    return (
      pointedTarget && (
        <KeyTargetOverlay target={pointedTarget} cardCount={cardCount}>
          <TutorialCue
            kind="pointer"
            placement="center"
            recallId={recallId}
            ground="light"
          />
        </KeyTargetOverlay>
      )
    );
  }

  function renderBoard({
    scene,
    playing: scenePlaying,
    onSceneEnd,
  }: TutorialStageBoardIntro) {
    return (
      <div
        ref={(element) => {
          keyboardAreaRef.current =
            element?.closest<HTMLElement>("[role=dialog]") ?? null;
        }}
        className="flex items-end justify-between"
        style={{
          width: `min(100cqw, (100cqh - ${POINTER_ROOM_PX}px) * ${100 / MAKE_24_BOARD_HEIGHT} + ${UNDO_COLUMN_WIDTH_PX}px, 32rem)`,
          paddingBottom: POINTER_ROOM_PX,
        }}
      >
        <div style={{ width: `calc(100% - ${UNDO_COLUMN_WIDTH_PX}px)` }}>
          <Make24ClearAnimation
            active={phase === "solved"}
            onComplete={handleClearAnimationComplete}
          >
            <TutorialCrossFadeIntroScene
              scene={scene}
              playing={scenePlaying}
              onSceneEnd={onSceneEnd}
            >
              {(showsGoal) => (
                <div className="relative">
                  <Make24Board
                    cards={showsGoal ? goalCards : boardState.cards}
                    selection={showsGoal ? null : selection}
                    operation={showsGoal ? null : input.operation}
                    completed={showsGoal || solved}
                    interactionDisabled={!playing}
                    keyboardShortcuts={
                      showsGoal ? undefined : keyboardShortcuts
                    }
                    onPressCard={(index) =>
                      press({ kind: "card", index }, () =>
                        input.pressCard(index),
                      )
                    }
                    onPressOperator={(operator) =>
                      press(
                        {
                          kind: "operator",
                          index: make24Operators.indexOf(operator),
                        },
                        () => input.pressOperator(operator),
                      )
                    }
                  />
                  {!showsGoal && renderCues()}
                </div>
              )}
            </TutorialCrossFadeIntroScene>
          </Make24ClearAnimation>
        </div>
        <div className="relative rounded-full">
          <Make24UndoPad
            canUndo={canUndo}
            onlyWayForward={playing && isLastMake24CardLeft(boardState.cards)}
            operation={input.operation}
            onUndo={undo}
          />
          {undoPointed && (
            <TutorialCue
              kind="pointer"
              placement="center"
              recallId={recallId}
              ground="light"
            />
          )}
        </div>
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
      title={MAKE_24_DISPLAY_NAME}
      pictogramSvg={pictogramSvg}
      background={<Make24Ground />}
      intro={make24Tutorial.intro}
      recap={make24TutorialRecap}
      message={
        hint && step === null
          ? describeMake24TutorialHint(boardState.cards, hint.combination)
          : getTutorialMessage(make24Tutorial, shownProgress, {
              entry: finish.entry,
              violationSettled: true,
            })
      }
      phase={shownProgress.phase}
      progress={getMake24TutorialProgressRatio(
        shownProgress.stepIndex,
        shownProgress.boardState,
      )}
      progressStepCount={MAKE_24_TUTORIAL_PROGRESS_STEP_COUNT}
      finish={finish}
      renderBoard={renderBoard}
      onIntroEnd={() => setProgress(finishTutorialIntro)}
      onRestart={handleRestart}
      onRequestHint={
        playing && step === null && !holding && !mustUndo && !hint
          ? showHint
          : null
      }
      renderHowToPlayDialog={(control) => (
        <Make24HowToPlayDialog {...control} />
      )}
      onClose={handleClose}
    />
  );
}

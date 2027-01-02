import {
  type ReactNode,
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { PlayAttention } from "@/components/PlayAttention";
import { playGroundTextClassName } from "@/components/play-ground-text";
import { TutorialCrossFadeIntroScene } from "@/components/TutorialCrossFadeIntroScene";
import { TutorialCue } from "@/components/TutorialCue";
import {
  type TutorialFinish,
  TutorialOverlay,
  type TutorialPlayStart,
  type TutorialStageBoardIntro,
} from "@/components/TutorialOverlay";
import type {
  MatchstickOperation,
  MatchstickRefusal,
} from "@/games/matchstick/play/use-matchstick-play";
import {
  getMatchstickPlaceKey,
  type MatchstickPlace,
} from "@/games/matchstick/puzzle/board";
import { countRemainingMatchstickMoves } from "@/games/matchstick/puzzle/moves";
import {
  findMatchstickTutorialHint,
  getMatchstickFreePlayMessage,
  MATCHSTICK_TUTORIAL_PROGRESS_STEP_COUNT,
  type MatchstickTutorialAction,
  type MatchstickTutorialBoardState,
  type MatchstickTutorialRuleId,
  type MatchstickTutorialStep,
  matchstickTutorial,
  matchstickTutorialPuzzle,
} from "@/games/matchstick/tutorial/tutorial";
import { MatchstickClearAnimation } from "@/games/matchstick/ui/board/clear/MatchstickClearAnimation";
import { MatchstickBoard } from "@/games/matchstick/ui/board/MatchstickBoard";
import { getMatchstickTargetLabel } from "@/games/matchstick/ui/board/place-label";
import { MatchstickHowToPlayDialog } from "@/games/matchstick/ui/MatchstickHowToPlayDialog";
import { matchstickGameIdentity } from "@/games/matchstick/ui/matchstick-game-identity";
import { useMatchstickSoundEffects } from "@/games/matchstick/ui/use-matchstick-sound-effects";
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

type MatchstickTutorialProgress = TutorialProgress<
  MatchstickTutorialRuleId,
  MatchstickTutorialBoardState
>;

type PlacedStep = {
  progress: MatchstickTutorialProgress;
  step: MatchstickTutorialStep;
  /** 置いたときに出ていた一言。変わった字を読む間、そのまま残す。 */
  message: TutorialMessage;
};

type MatchstickTutorialProps = {
  open: boolean;
  playStart?: TutorialPlayStart;
  initialProgress?: MatchstickTutorialProgress;
  onClose: () => void;
};

const soundProgressByPhase = {
  intro: "playing",
  playing: "playing",
  solved: "clearing",
  completed: "result",
} as const satisfies Record<TutorialPhase, GameProgress>;

/** 置いて変わった字を読む間、次の一言へ替えずに待つ。 */
const RESULT_READING_MS = 900;
/** 置く場所を探す手が、ここまで止まったら示す。 */
const SEARCH_IDLE_MS = 6000;

const goalBoardState = matchstickTutorial.goal();

export function MatchstickTutorial({
  open,
  playStart,
  initialProgress,
  onClose,
}: MatchstickTutorialProps) {
  const [progress, setProgress] = useState<MatchstickTutorialProgress>(
    () => initialProgress ?? startTutorial(matchstickTutorial),
  );
  // 引っ張る1つの動きの中で棒を持つ操作と置く操作が続くので、描いた進み具合ではなく最新の進み具合から進める。
  const latestProgressRef = useRef(progress);
  useLayoutEffect(() => {
    latestProgressRef.current = progress;
  }, [progress]);
  const [hintRequestedProgress, setHintRequestedProgress] =
    useState<MatchstickTutorialProgress | null>(null);
  const [recall, setRecall] = useState<{
    progress: MatchstickTutorialProgress;
    id: number;
  } | null>(null);
  const recallIdRef = useRef(0);
  const [operation, setOperation] = useState<MatchstickOperation | null>(null);
  const [refusal, setRefusal] = useState<MatchstickRefusal | null>(null);
  const feedbackIdRef = useRef(0);

  useMatchstickSoundEffects(
    operation,
    refusal,
    soundProgressByPhase[progress.phase],
  );

  const [placedStep, setPlacedStep] = useState<PlacedStep | null>(null);
  const [destinationShownProgress, setDestinationShownProgress] =
    useState<MatchstickTutorialProgress | null>(null);
  const boardAreaRef = useRef<HTMLDivElement>(null);

  const { boardState } = progress;
  const { liftedStick } = boardState;
  const { step } = getTutorialSituation(matchstickTutorial, progress);
  const playing = progress.phase === "playing";
  const reading =
    placedStep !== null && placedStep.progress === progress ? placedStep : null;
  const hintRequestable = playing && step === null && reading === null;
  const foundHint =
    hintRequestable && hintRequestedProgress === progress
      ? findMatchstickTutorialHint(boardState)
      : null;
  const hint = foundHint?.kind === "target" ? foundHint : null;
  const searching = open && playing && step !== null && liftedStick !== null;
  const destinationShown = searching && destinationShownProgress === progress;
  const finish: TutorialFinish = playStart
    ? {
        entry: "home",
        difficulty: playStart.difficulty,
        onStartPlay() {
          reset();
          playStart.onStart();
        },
      }
    : { entry: "play", onReturnToPlay: handleClose };

  const cuedPlace = getCuedPlace();
  const message = getMessage();

  function getCuedPlace(): MatchstickPlace | null {
    if (!playing) {
      return null;
    }
    if (step === null) {
      return hint?.target ?? null;
    }
    if (liftedStick === null) {
      return step.stick;
    }
    return destinationShown ? step.destination : null;
  }

  function getMessage(): TutorialMessage {
    if (reading !== null) {
      return reading.message;
    }
    if (destinationShown && step !== null) {
      return step.destinationMessage;
    }
    if (searching && step !== null) {
      return step.placeMessage;
    }
    if (hint !== null) {
      return hint.message;
    }
    if (hintRequestable && !progress.violated) {
      return getMatchstickFreePlayMessage(boardState);
    }
    return getTutorialMessage(matchstickTutorial, progress, {
      entry: finish.entry,
      violationSettled: true,
    });
  }

  useEffect(() => {
    if (placedStep === null) {
      return;
    }
    const timer = window.setTimeout(
      () => setPlacedStep(null),
      RESULT_READING_MS,
    );
    return () => window.clearTimeout(timer);
  }, [placedStep]);

  useEffect(() => {
    if (!searching) {
      return;
    }
    const timer = window.setTimeout(
      () => setDestinationShownProgress(progress),
      SEARCH_IDLE_MS,
    );
    return () => window.clearTimeout(timer);
  }, [searching, progress]);

  const releaseStick = useEffectEvent(() => perform({ kind: "release" }));
  const holding = open && playing && liftedStick !== null;
  // 本番の盤は画面の広い範囲で押しを受けるが、ここの盤は式の大きさしか無いので、盤の外の押しも受けて棒を放す。
  useEffect(() => {
    if (!holding) {
      return;
    }
    function handlePointerDown({ target }: PointerEvent): void {
      const boardArea = boardAreaRef.current;
      if (
        target instanceof Element &&
        boardArea !== null &&
        !boardArea.contains(target) &&
        target.closest("button, a") === null &&
        boardArea.closest("[role=dialog]")?.contains(target)
      ) {
        releaseStick();
      }
    }
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [holding]);

  const releaseStickOnEscape = useEffectEvent((event: KeyboardEvent) => {
    // 遊び方はチュートリアルのダイアログの外へ描かれる。そこでの Esc は遊び方を閉じる操作なので、持っている棒には効かせない。
    const { target } = event;
    const boardArea = boardAreaRef.current;
    const targetsTutorial =
      target === document.body ||
      (target instanceof Node &&
        boardArea?.closest("[role=dialog]")?.contains(target));
    if (
      !targetsTutorial ||
      event.key !== "Escape" ||
      event.defaultPrevented ||
      liftedStick === null
    ) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    perform({ kind: "release" });
    if (boardArea?.contains(document.activeElement)) {
      const label = getMatchstickTargetLabel(
        boardState.board,
        liftedStick,
        "lifted-stick",
      );
      boardArea
        .querySelector<HTMLElement>(`[aria-label="${label}"]`)
        ?.focus({ preventScroll: true });
    }
  });

  useEffect(() => {
    if (!holding) {
      return;
    }
    // Esc でチュートリアルを閉じる操作は document で受けられるので、それより先に window で受ける。
    window.addEventListener("keydown", releaseStickOnEscape, { capture: true });
    return () =>
      window.removeEventListener("keydown", releaseStickOnEscape, {
        capture: true,
      });
  }, [holding]);

  const handleClearAnimationComplete = useCallback(() => {
    setProgress(completeTutorial);
  }, []);

  function perform(action: MatchstickTutorialAction): void {
    const current = latestProgressRef.current;
    const next = performTutorialAction(matchstickTutorial, current, action);
    if (next === current) {
      if (getTutorialSituation(matchstickTutorial, current).step !== null) {
        recallIdRef.current += 1;
        setRecall({ progress: current, id: recallIdRef.current });
        setDestinationShownProgress(current);
      }
      return;
    }
    if (action.kind === "lift" && next.violated) {
      feedbackIdRef.current += 1;
      setRefusal({ id: feedbackIdRef.current, stick: action.stick });
    }
    if (
      action.kind === "move" &&
      next.boardState.board !== current.boardState.board
    ) {
      feedbackIdRef.current += 1;
      setOperation({
        id: feedbackIdRef.current,
        stick: action.stick,
        destination: action.destination,
      });
    }
    const { step: finishedStep } = getTutorialSituation(
      matchstickTutorial,
      current,
    );
    if (finishedStep !== null && next.stepIndex !== current.stepIndex) {
      setPlacedStep({ progress: next, step: finishedStep, message });
    }
    latestProgressRef.current = next;
    setProgress(next);
  }

  function requestHint(): void {
    if (findMatchstickTutorialHint(boardState)?.kind === "release") {
      perform({ kind: "release" });
    }
    setHintRequestedProgress(latestProgressRef.current);
  }

  function reset(): void {
    setHintRequestedProgress(null);
    setRecall(null);
    setPlacedStep(null);
    setDestinationShownProgress(null);
    setOperation(null);
    setRefusal(null);
    setProgress(startTutorial(matchstickTutorial));
  }

  function handleRestart(): void {
    reset();
    setProgress(finishTutorialIntro);
  }

  function handleClose(): void {
    reset();
    onClose();
  }

  function createPlaceOverlays(): ReadonlyMap<string, ReactNode> {
    return new Map([
      ...(cuedPlace === null
        ? []
        : [
            [
              getMatchstickPlaceKey(cuedPlace),
              // 指は、細い棒の下に続く棒や、持っている棒を隠すので出さない。
              <TutorialCue
                key="mark"
                kind="mark"
                recallId={recall?.progress === progress ? recall.id : null}
                ground="light"
              />,
            ] as const,
          ]),
      ...(reading === null
        ? []
        : [
            [
              getMatchstickPlaceKey(reading.step.destination),
              <TutorialCue
                key="acknowledgement"
                kind="acknowledgement"
                id={operation?.id ?? 0}
                ground="light"
              />,
            ] as const,
          ]),
    ]);
  }

  function renderBoard({
    scene,
    playing: introPlaying,
    onSceneEnd,
  }: TutorialStageBoardIntro) {
    return (
      <div className="w-full max-w-120 px-2 py-8">
        <MatchstickClearAnimation
          active={progress.phase === "solved"}
          onComplete={handleClearAnimationComplete}
        >
          <TutorialCrossFadeIntroScene
            scene={scene}
            playing={introPlaying}
            onSceneEnd={onSceneEnd}
          >
            {(showsGoal) => {
              const shown = showsGoal ? goalBoardState : boardState;
              return (
                <>
                  <p
                    className={cn(
                      "mb-4 text-center text-muted-foreground text-play-meta",
                      playGroundTextClassName,
                      showsGoal && "invisible",
                    )}
                  >
                    あと
                    <PlayAttention
                      attentionId={refusal?.id}
                      className="ml-1 inline-flex font-medium font-ui text-foreground/80"
                    >
                      {`${countRemainingMatchstickMoves(matchstickTutorialPuzzle, shown.board)}本`}
                    </PlayAttention>
                  </p>
                  <div ref={showsGoal ? undefined : boardAreaRef}>
                    <MatchstickBoard
                      puzzle={matchstickTutorialPuzzle}
                      board={shown.board}
                      liftedStick={shown.liftedStick}
                      refusal={showsGoal ? null : refusal}
                      interactionDisabled={showsGoal || !playing}
                      onlyDraggableStick={step?.stick ?? null}
                      placeOverlays={
                        showsGoal ? undefined : createPlaceOverlays()
                      }
                      onLiftStick={(stick) => perform({ kind: "lift", stick })}
                      onReleaseStick={() => perform({ kind: "release" })}
                      onMoveStick={(stick, destination) =>
                        perform({ kind: "move", stick, destination })
                      }
                    />
                  </div>
                </>
              );
            }}
          </TutorialCrossFadeIntroScene>
        </MatchstickClearAnimation>
      </div>
    );
  }

  return (
    <TutorialOverlay
      open={open}
      game={matchstickGameIdentity}
      intro={matchstickTutorial.intro}
      recap={matchstickTutorial.rules.map((rule) => rule.label)}
      message={message}
      phase={progress.phase}
      progress={
        progress.phase === "solved" || progress.phase === "completed"
          ? 1
          : progress.stepIndex / MATCHSTICK_TUTORIAL_PROGRESS_STEP_COUNT
      }
      progressStepCount={MATCHSTICK_TUTORIAL_PROGRESS_STEP_COUNT}
      finish={finish}
      renderBoard={renderBoard}
      onIntroEnd={() => setProgress(finishTutorialIntro)}
      onRestart={handleRestart}
      renderHowToPlayDialog={(control) => (
        <MatchstickHowToPlayDialog {...control} />
      )}
      onRequestHint={hintRequestable && hint === null ? requestHint : null}
      onClose={handleClose}
    />
  );
}

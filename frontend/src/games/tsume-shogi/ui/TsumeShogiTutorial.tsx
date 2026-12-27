import {
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import { TutorialCrossFadeIntroScene } from "@/components/TutorialCrossFadeIntroScene";
import {
  type TutorialFinish,
  TutorialOverlay,
  type TutorialPlayStart,
  type TutorialStageBoardIntro,
} from "@/components/TutorialOverlay";
import type { GameProgress } from "@/games/play";
import { TSUME_SHOGI_DISPLAY_NAME } from "@/games/tsume-shogi/display-name";
import {
  describeTsumeShogiOperation,
  type TsumeShogiOperation,
} from "@/games/tsume-shogi/play/tsume-shogi-operation";
import { TSUME_SHOGI_DEFENDER_REPLY_DELAY_MS } from "@/games/tsume-shogi/play/use-tsume-shogi-play";
import {
  findTsumeShogiDefenderKing,
  type TsumeShogiSquare,
} from "@/games/tsume-shogi/puzzle/position";
import {
  canUndoTsumeShogiSession,
  getTsumeShogiSessionPhase,
  isTsumeShogiSessionOnWrongLine,
  type TsumeShogiSessionTurn,
} from "@/games/tsume-shogi/session/session";
import {
  findTsumeShogiTutorialHint,
  getTsumeShogiTutorialHintKeySquares,
  getTsumeShogiTutorialMark,
  getTsumeShogiTutorialProgressRatio,
  TSUME_SHOGI_TUTORIAL_PROGRESS_STEP_COUNT,
  type TsumeShogiTutorialAction,
  type TsumeShogiTutorialBoardState,
  type TsumeShogiTutorialMark,
  type TsumeShogiTutorialRuleId,
  type TsumeShogiTutorialSituation,
  type TsumeShogiTutorialTarget,
  tsumeShogiTutorial,
} from "@/games/tsume-shogi/tutorial/tutorial";
import { TsumeShogiGround } from "@/games/tsume-shogi/ui/TsumeShogiGround";
import { TsumeShogiHowToPlayDialog } from "@/games/tsume-shogi/ui/TsumeShogiHowToPlayDialog";
import { TsumeShogiTutorialBoard } from "@/games/tsume-shogi/ui/TsumeShogiTutorial/TsumeShogiTutorialBoard";
import { tsumeShogiGroundDesign } from "@/games/tsume-shogi/ui/tsume-shogi-ground-design";
import { tsumeShogiPictogram } from "@/games/tsume-shogi/ui/tsume-shogi-pictogram";
import { useTsumeShogiSoundEffects } from "@/games/tsume-shogi/ui/use-tsume-shogi-sound-effects";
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

type TsumeShogiTutorialProps = {
  open: boolean;
  playStart?: TutorialPlayStart;
  initialProgress?: TsumeShogiTutorialProgress;
  onClose: () => void;
};

type TsumeShogiTutorialProgress = TutorialProgress<
  TsumeShogiTutorialRuleId,
  TsumeShogiTutorialBoardState
>;

/** 玉の移動が終わる前に次の印を出さないための間合い。 */
const NEXT_STEP_CUE_DELAY_MS = 450;

const promotionMessage: TutorialMessage = {
  headline: "成ると裏返って\n動きが変わります",
  detail: "成っても成らなくても王手です",
};

const goalState = tsumeShogiTutorial.goal();

const soundProgressByPhase = {
  intro: "playing",
  playing: "playing",
  solved: "clearing",
  completed: "result",
} as const satisfies Record<TutorialPhase, GameProgress>;

function getSpotlitSquares(
  state: TsumeShogiTutorialBoardState,
  keySquares: readonly TsumeShogiSquare[],
  target: TsumeShogiTutorialTarget | null,
  mark: TsumeShogiTutorialMark | null,
): TsumeShogiSquare[] | null {
  if (
    keySquares.length === 0 ||
    target === null ||
    target.type === "undo" ||
    mark?.type === "undo"
  ) {
    return null;
  }
  return [
    ...keySquares,
    ...(mark?.type === "square" ? [mark.square] : []),
    ...(state.selection?.type === "board" ? [state.selection.square] : []),
  ];
}

export function TsumeShogiTutorial({
  open,
  playStart,
  initialProgress,
  onClose,
}: TsumeShogiTutorialProps) {
  const [progress, setProgress] = useState<TsumeShogiTutorialProgress>(
    () => initialProgress ?? startTutorial(tsumeShogiTutorial),
  );
  const [operation, setOperation] = useState<TsumeShogiOperation | null>(null);
  const operationIdRef = useRef(0);
  const boardAreaRef = useRef<HTMLDivElement>(null);
  const [restoredTurn, setRestoredTurn] =
    useState<TsumeShogiSessionTurn | null>(null);
  const [steppedProgress, setSteppedProgress] =
    useState<TsumeShogiTutorialProgress | null>(null);
  const [cueReadyProgress, setCueReadyProgress] =
    useState<TsumeShogiTutorialProgress | null>(null);
  const [hintRequestedTurns, setHintRequestedTurns] = useState<
    readonly TsumeShogiSessionTurn[] | null
  >(null);
  const [missedStepIndex, setMissedStepIndex] = useState<number | null>(null);
  const [recall, setRecall] = useState<{
    progress: TsumeShogiTutorialProgress;
    id: number;
  } | null>(null);
  const situation: TsumeShogiTutorialSituation = getTutorialSituation(
    tsumeShogiTutorial,
    progress,
  );
  const { step } = situation;
  const guiding = step !== null;
  const playing = progress.phase === "playing";
  const session = progress.boardState;
  const sessionPhase = getTsumeShogiSessionPhase(session);
  const recallId = recall?.progress === progress ? recall.id : null;
  const cueWaiting =
    playing && progress === steppedProgress && cueReadyProgress !== progress;
  const hintShown = playing && !guiding && hintRequestedTurns === session.turns;
  const fixingWrongLine =
    playing && !guiding && isTsumeShogiSessionOnWrongLine(session);
  function getGuidedTarget(): TsumeShogiTutorialTarget | null {
    if (step === null) {
      return null;
    }
    return step.target.type === "choice" &&
      missedStepIndex === progress.stepIndex &&
      !isTsumeShogiSessionOnWrongLine(session)
      ? { type: "move", move: step.target.move }
      : step.target;
  }
  const target: TsumeShogiTutorialTarget | null =
    !playing || cueWaiting
      ? null
      : (getGuidedTarget() ??
        (fixingWrongLine
          ? { type: "undo" }
          : hintShown
            ? findTsumeShogiTutorialHint(session)
            : null));
  const mark = target ? getTsumeShogiTutorialMark(target, session) : null;
  const keySquares =
    step?.keySquares ??
    (hintShown ? getTsumeShogiTutorialHintKeySquares(session) : []);
  const spotlitSquares = getSpotlitSquares(session, keySquares, target, mark);
  const kingSquare = findTsumeShogiDefenderKing(session.puzzleState);
  const hintRequestable =
    playing &&
    !guiding &&
    !hintShown &&
    !fixingWrongLine &&
    findTsumeShogiTutorialHint(session) !== null;

  useTsumeShogiSoundEffects(
    operation,
    soundProgressByPhase[progress.phase],
    kingSquare,
  );

  useEffect(() => {
    if (!open || !cueWaiting) {
      return;
    }
    const timer = window.setTimeout(
      () => setCueReadyProgress(progress),
      NEXT_STEP_CUE_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [open, progress, cueWaiting]);

  const dispatch = useCallback(
    (action: TsumeShogiTutorialAction) => {
      const next = performTutorialAction(tsumeShogiTutorial, progress, action);
      if (next === progress) {
        if (guiding && action.type !== "defender-reply") {
          setRecall((current) => ({
            progress,
            id: current?.progress === progress ? current.id + 1 : 0,
          }));
        }
        return;
      }
      setProgress(next);
      if (next.stepIndex !== progress.stepIndex) {
        setSteppedProgress(next);
      }
      if (next.violated && guiding) {
        setMissedStepIndex(next.stepIndex);
      }
      const rewound =
        next.boardState.turns.length < progress.boardState.turns.length;
      if (rewound) {
        setRestoredTurn(next.boardState.turns.at(-1) ?? null);
        setOperation(null);
        return;
      }
      const operationType = describeTsumeShogiOperation(
        progress.boardState,
        next.boardState,
      );
      if (operationType) {
        // やり直しても前の回の操作IDと重ならないようにする。
        operationIdRef.current += 1;
        setOperation({ id: operationIdRef.current, type: operationType });
      }
    },
    [progress, guiding],
  );

  useEffect(() => {
    if (!open || !session.defenderReplyPending) {
      return;
    }
    const timer = window.setTimeout(
      () => dispatch({ type: "defender-reply" }),
      TSUME_SHOGI_DEFENDER_REPLY_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [open, session.defenderReplyPending, dispatch]);

  const choosingPromotion = playing && session.promotionChoice !== null;
  const cancelPromotionOnEscape = useEffectEvent((event: KeyboardEvent) => {
    // 遊び方はチュートリアルのダイアログの外へ描かれる。そこでの Esc は遊び方を閉じる操作なので、成るかの選びには効かせない。
    const { target } = event;
    const targetsTutorial =
      target === document.body ||
      (target instanceof Node &&
        boardAreaRef.current?.closest('[role="dialog"]')?.contains(target));
    if (!targetsTutorial || event.key !== "Escape" || event.defaultPrevented) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    dispatch({ type: "cancel-promotion" });
  });

  useEffect(() => {
    if (!open || !choosingPromotion) {
      return;
    }
    // Esc でチュートリアルを閉じる操作は document で受けられるので、それより先に window で受ける。
    window.addEventListener("keydown", cancelPromotionOnEscape, {
      capture: true,
    });
    return () =>
      window.removeEventListener("keydown", cancelPromotionOnEscape, {
        capture: true,
      });
  }, [open, choosingPromotion]);

  const handleClearAnimationComplete = useCallback(() => {
    setProgress(completeTutorial);
  }, []);

  function handleIntroEnd(): void {
    setProgress(finishTutorialIntro);
  }

  function restart(): void {
    setSteppedProgress(null);
    setCueReadyProgress(null);
    setHintRequestedTurns(null);
    setMissedStepIndex(null);
    setRecall(null);
    setOperation(null);
    setRestoredTurn(null);
    setProgress(startTutorial(tsumeShogiTutorial));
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

  function getMessage(): TutorialMessage {
    if (playing && guiding && session.promotionChoice !== null) {
      return promotionMessage;
    }
    if (recallId !== null && step && !progress.violated) {
      return step.strayMessage ?? step.message;
    }
    if (
      target?.type === "choice" &&
      session.selection !== null &&
      !progress.violated
    ) {
      return target.choosingMessage;
    }
    return getTutorialMessage(tsumeShogiTutorial, progress, {
      entry: finish.entry,
      // 1回の押す操作で決まる手なので、一瞬だけ違反になる途中の状態は無い。
      violationSettled: true,
    });
  }

  function renderBoard({
    scene,
    playing: scenePlaying,
    onSceneEnd,
  }: TutorialStageBoardIntro) {
    return (
      <div
        ref={boardAreaRef}
        className="flex size-full items-start justify-center"
      >
        <TutorialCrossFadeIntroScene
          scene={scene}
          playing={scenePlaying}
          onSceneEnd={onSceneEnd}
        >
          {(showsGoal) => (
            <div className="flex size-full items-start justify-center">
              <TsumeShogiTutorialBoard
                state={showsGoal ? goalState : session}
                goalShown={showsGoal}
                clearing={!showsGoal && progress.phase === "solved"}
                mated={
                  showsGoal ||
                  progress.phase === "solved" ||
                  progress.phase === "completed"
                }
                acceptsInput={
                  !showsGoal && playing && sessionPhase === "attacker"
                }
                solving={!showsGoal && playing}
                waitingForReply={playing && sessionPhase === "defender"}
                mark={showsGoal || scene !== null ? null : mark}
                recallId={recallId}
                restoredTurn={restoredTurn}
                spotlitSquares={
                  showsGoal || scene !== null ? null : spotlitSquares
                }
                canUndo={canUndoTsumeShogiSession(session)}
                onAction={dispatch}
                onClearAnimationComplete={handleClearAnimationComplete}
              />
            </div>
          )}
        </TutorialCrossFadeIntroScene>
      </div>
    );
  }

  return (
    <TutorialOverlay
      presentation="stage"
      open={open}
      title={TSUME_SHOGI_DISPLAY_NAME}
      pictogram={tsumeShogiPictogram}
      background={<TsumeShogiGround />}
      groundDesign={tsumeShogiGroundDesign}
      intro={tsumeShogiTutorial.intro}
      recap={tsumeShogiTutorial.rules.map((rule) => rule.label)}
      message={getMessage()}
      phase={progress.phase}
      spotlighting={spotlitSquares !== null}
      progress={
        progress.phase === "solved" || progress.phase === "completed"
          ? 1
          : getTsumeShogiTutorialProgressRatio(progress.stepIndex)
      }
      progressStepCount={TSUME_SHOGI_TUTORIAL_PROGRESS_STEP_COUNT}
      finish={finish}
      renderBoard={renderBoard}
      onIntroEnd={handleIntroEnd}
      onRestart={handleRestart}
      renderHowToPlayDialog={(control) => (
        <TsumeShogiHowToPlayDialog {...control} />
      )}
      onRequestHint={
        hintRequestable ? () => setHintRequestedTurns(session.turns) : null
      }
      onClose={handleClose}
    />
  );
}

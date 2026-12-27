import { useCallback, useRef, useState } from "react";
import { TutorialCrossFadeIntroScene } from "@/components/TutorialCrossFadeIntroScene";
import { TutorialCue } from "@/components/TutorialCue";
import {
  type TutorialFinish,
  TutorialOverlay,
  type TutorialPlayStart,
  type TutorialStageBoardIntro,
} from "@/components/TutorialOverlay";
import type { GameProgress } from "@/games/play";
import { SOLITAIRE_DISPLAY_NAME } from "@/games/solitaire/display-name";
import {
  createSolitaireOperation,
  type SolitaireOperation,
} from "@/games/solitaire/play/use-solitaire-play";
import type { SolitairePile } from "@/games/solitaire/puzzle/pile-selection";
import type { SolitaireMove } from "@/games/solitaire/puzzle/rules";
import type { SolitaireState } from "@/games/solitaire/puzzle/state";
import {
  describeSolitaireTutorialOffStep,
  describeSolitaireTutorialStep,
  findSolitaireTutorialHint,
  getSolitaireTutorialHintMark,
  getSolitaireTutorialProgressRatio,
  getSolitaireTutorialStepMark,
  isSolitaireTutorialHintKept,
  SOLITAIRE_TUTORIAL_PROGRESS_STEP_COUNT,
  type SolitaireTutorialBoardState,
  type SolitaireTutorialMark,
  type SolitaireTutorialRuleId,
  solitaireTutorial,
} from "@/games/solitaire/tutorial/tutorial";
import {
  getSolitaireColumnCardPosition,
  getSolitairePileTopPosition,
  type SolitaireBoardGeometry,
} from "@/games/solitaire/ui/board/board-geometry";
import { getSolitaireCardRadius } from "@/games/solitaire/ui/board/card-layout";
import { SolitaireBoard } from "@/games/solitaire/ui/board/SolitaireBoard";
import { SolitaireCardText } from "@/games/solitaire/ui/SolitaireCardText";
import { SolitaireGround } from "@/games/solitaire/ui/SolitaireGround";
import { SolitaireHowToPlayDialog } from "@/games/solitaire/ui/SolitaireHowToPlayDialog";
import { solitaireGroundDesign } from "@/games/solitaire/ui/solitaire-ground-design";
import { solitairePictogram } from "@/games/solitaire/ui/solitaire-pictogram";
import { useSolitaireSoundEffects } from "@/games/solitaire/ui/use-solitaire-sound-effects";
import {
  completeTutorial,
  finishTutorialIntro,
  getTutorialMessage,
  getTutorialSituation,
  performTutorialAction,
  startTutorial,
  type TutorialMessage,
  type TutorialProgress,
} from "@/games/tutorial";
import { prefersReducedMotion } from "@/lib/motion";

type SolitaireTutorialProps = {
  open: boolean;
  playStart?: TutorialPlayStart;
  initialProgress?: SolitaireTutorialProgress;
  onClose: () => void;
};

type SolitaireTutorialProgress = TutorialProgress<
  SolitaireTutorialRuleId,
  SolitaireTutorialBoardState
>;

const goalState = solitaireTutorial.goal().state;

const gameProgressByPhase = {
  intro: "playing",
  playing: "playing",
  solved: "clearing",
  completed: "result",
} as const satisfies Record<SolitaireTutorialProgress["phase"], GameProgress>;

function canAnimateCards(): boolean {
  return (
    typeof HTMLElement.prototype.animate === "function" &&
    !prefersReducedMotion()
  );
}

function createOperation(
  next: SolitaireTutorialProgress,
  id: number,
): SolitaireOperation | null {
  const { lastPress } = next.boardState;
  return lastPress === null
    ? null
    : createSolitaireOperation(
        id,
        lastPress.selection,
        lastPress.stateBefore,
        next.phase === "solved",
      );
}

function getMarkBox(
  geometry: SolitaireBoardGeometry,
  state: SolitaireState,
  { pile, cardCount }: SolitaireTutorialMark,
) {
  const { cardWidth, cardHeight } = geometry;
  if (pile.pile !== "column" || cardCount === 0) {
    return {
      ...getSolitairePileTopPosition(geometry, state, pile),
      width: cardWidth,
      height: cardHeight,
    };
  }
  const length = state.columns[pile.columnIndex]?.length ?? 0;
  const first = getSolitaireColumnCardPosition(
    geometry,
    pile.columnIndex,
    length - cardCount,
  );
  const last = getSolitaireColumnCardPosition(
    geometry,
    pile.columnIndex,
    length - 1,
  );
  return {
    ...first,
    width: cardWidth,
    height: last.top - first.top + cardHeight,
  };
}

function renderMark(
  geometry: SolitaireBoardGeometry,
  state: SolitaireState,
  mark: SolitaireTutorialMark,
  recallId: number | null,
) {
  const box = getMarkBox(geometry, state, mark);
  return (
    <span
      aria-hidden="true"
      data-tutorial-mark={mark.pile.pile}
      data-tutorial-mark-column={
        mark.pile.pile === "column" ? mark.pile.columnIndex + 1 : undefined
      }
      data-tutorial-mark-suit={
        mark.pile.pile === "foundation" ? mark.pile.suit : undefined
      }
      className="pointer-events-none absolute"
      style={{
        ...box,
        borderRadius: getSolitaireCardRadius(geometry.cardWidth),
      }}
    >
      {mark.pile.pile === "column" ? (
        <TutorialCue kind="pointer" recallId={recallId} />
      ) : (
        <>
          <TutorialCue kind="mark" recallId={recallId} />
          {/* 指が札の印をなるべく隠さないよう、列との間まで広げた枠の中央を指す。 */}
          <span
            className="absolute inset-x-0 top-0"
            style={{ height: geometry.columnTop }}
          >
            <TutorialCue
              kind="pointer"
              outlined={false}
              recallId={recallId}
              placement="center"
            />
          </span>
        </>
      )}
    </span>
  );
}

export function SolitaireTutorial({
  open,
  playStart,
  initialProgress,
  onClose,
}: SolitaireTutorialProps) {
  const [progress, setProgress] = useState<SolitaireTutorialProgress>(
    () => initialProgress ?? startTutorial(solitaireTutorial),
  );
  const [operation, setOperation] = useState<SolitaireOperation | null>(null);
  const [cardsMoving, setCardsMoving] = useState(false);
  const [stockPreviewVisible, setStockPreviewVisible] = useState(false);
  const [progressBeforeMove, setProgressBeforeMove] =
    useState<SolitaireTutorialProgress | null>(null);
  // 手を打ってから、その手の札が動き始めるまでの間か。盤面は、前の操作の動き（移した札や、当てて戻した札）の後始末でも
  // 動き終えたと知らせるので、打った手の札が動き始める前に届いた知らせでは、留めた一言と進み具合を戻さない。
  const awaitingCardMotionRef = useRef(false);
  const [hint, setHint] = useState<{
    move: SolitaireMove;
    requestedProgress: SolitaireTutorialProgress;
  } | null>(null);
  const [offStep, setOffStep] = useState<{
    progress: SolitaireTutorialProgress;
    pile: SolitairePile;
  } | null>(null);
  // 操作の `id` は、もう一度始めても本番の効果音が同じ知らせとみなさないよう、開いている間ずっと増やす。
  const nextOperationIdRef = useRef(1);
  const [recall, setRecall] = useState<{
    progress: SolitaireTutorialProgress;
    id: number;
  } | null>(null);
  const situation = getTutorialSituation(solitaireTutorial, progress);
  const guiding = situation.step !== null;
  const { boardState } = progress;
  const solving = progress.phase === "playing";
  const hintShown = !guiding && hint !== null;
  const recallId = recall?.progress === progress ? recall.id : null;
  const offStepPile =
    guiding && offStep?.progress === progress ? offStep.pile : null;
  const shownProgress = progressBeforeMove ?? progress;
  const guidedMoveShowing =
    progressBeforeMove !== null &&
    getTutorialSituation(solitaireTutorial, progressBeforeMove).step !== null;
  const mark =
    !solving || cardsMoving
      ? null
      : guiding
        ? getSolitaireTutorialStepMark(situation, boardState)
        : hint !== null
          ? getSolitaireTutorialHintMark(boardState, hint.move)
          : null;

  const violationShown =
    progress.violated &&
    recallId === null &&
    !(hint?.requestedProgress === progress && mark !== null);

  useSolitaireSoundEffects(
    operation,
    gameProgressByPhase[progress.phase],
    boardState.selectedSource,
  );

  function handleRequestHint(): void {
    const move = findSolitaireTutorialHint(boardState);
    setHint(move === null ? null : { move, requestedProgress: progress });
  }

  const handleClearAnimationComplete = useCallback(() => {
    setProgress(completeTutorial);
  }, []);

  const handleCardMotionActivityChange = useCallback((active: boolean) => {
    setCardsMoving(active);
    if (active) {
      awaitingCardMotionRef.current = false;
    } else if (!awaitingCardMotionRef.current) {
      setProgressBeforeMove(null);
    }
  }, []);

  function handleIntroEnd(): void {
    setProgress(finishTutorialIntro);
  }

  function handleSelectPile(pile: SolitairePile): void {
    const next = performTutorialAction(solitaireTutorial, progress, { pile });
    if (next === progress) {
      if (guiding) {
        setOffStep({ progress, pile });
        setRecall((current) => ({
          progress,
          id: current?.progress === progress ? current.id + 1 : 0,
        }));
      }
      return;
    }
    setProgress(next);
    if (
      hint !== null &&
      !isSolitaireTutorialHintKept(hint.move, boardState, next.boardState)
    ) {
      setHint(null);
    }
    const moved = next.boardState.lastPress?.selection.type === "move";
    if (moved && canAnimateCards()) {
      // 成立した手の移動中に、前の違反と矛盾する表示を残さない。
      setProgressBeforeMove((held) => held ?? { ...progress, violated: false });
      awaitingCardMotionRef.current = true;
    }
    setOperation(createOperation(next, nextOperationIdRef.current++));
  }

  function reset(): void {
    awaitingCardMotionRef.current = false;
    setStockPreviewVisible(false);
    setHint(null);
    setOffStep(null);
    setProgressBeforeMove(null);
    setRecall(null);
    setOperation(null);
    setProgress(startTutorial(solitaireTutorial));
  }

  function handleRestart(): void {
    reset();
    setProgress(finishTutorialIntro);
  }

  function handleClose(): void {
    reset();
    onClose();
  }

  function handleStartPlay(): void {
    reset();
    playStart?.onStart();
  }

  const finish: TutorialFinish = playStart
    ? {
        entry: "home",
        difficulty: playStart.difficulty,
        onStartPlay: handleStartPlay,
      }
    : { entry: "play", onReturnToPlay: handleClose };

  function describeProgress(
    shown: SolitaireTutorialProgress,
    violationOnScreen: boolean,
  ): TutorialMessage {
    if (shown.phase === "playing" && !violationOnScreen) {
      const { step } = getTutorialSituation(solitaireTutorial, shown);
      return step !== null
        ? describeSolitaireTutorialStep(step, shown.boardState)
        : solitaireTutorial.freePlay;
    }
    return getTutorialMessage(
      solitaireTutorial,
      { ...shown, violated: violationOnScreen },
      {
        entry: finish.entry,
        // 1回のタップで決まる手なので、一瞬だけ違反になる途中の状態は無い。
        violationSettled: true,
      },
    );
  }

  function getMessage(): TutorialMessage {
    if (progressBeforeMove !== null) {
      return describeProgress(progressBeforeMove, false);
    }
    if (offStepPile !== null && situation.step !== null) {
      return describeSolitaireTutorialOffStep(
        situation.step,
        boardState,
        offStepPile,
      );
    }
    return describeProgress(progress, violationShown);
  }

  const progressRatio =
    shownProgress.phase === "solved" || shownProgress.phase === "completed"
      ? 1
      : getSolitaireTutorialProgressRatio(
          shownProgress.stepIndex,
          shownProgress.boardState,
        );

  function renderBoard({
    scene,
    playing,
    onSceneEnd,
  }: TutorialStageBoardIntro) {
    return (
      <TutorialCrossFadeIntroScene
        scene={scene}
        playing={playing}
        onSceneEnd={onSceneEnd}
      >
        {(showsGoal) => (
          <div className="size-full pt-2">
            <SolitaireBoard
              state={showsGoal ? goalState : boardState.state}
              selectedSource={showsGoal ? null : boardState.selectedSource}
              operation={showsGoal ? null : operation}
              interactionDisabled={showsGoal || !solving || guidedMoveShowing}
              onSelectPile={handleSelectPile}
              stockPreview={
                solving
                  ? {
                      visible: stockPreviewVisible,
                      onToggle: () =>
                        setStockPreviewVisible((visible) => !visible),
                    }
                  : undefined
              }
              onCardMotionActivityChange={
                showsGoal ? undefined : handleCardMotionActivityChange
              }
              onClearAnimationComplete={
                showsGoal ? undefined : handleClearAnimationComplete
              }
              renderOverlay={(geometry) =>
                showsGoal || mark === null
                  ? null
                  : renderMark(geometry, boardState.state, mark, recallId)
              }
            />
          </div>
        )}
      </TutorialCrossFadeIntroScene>
    );
  }

  return (
    <TutorialOverlay
      presentation="stage"
      open={open}
      title={SOLITAIRE_DISPLAY_NAME}
      pictogram={solitairePictogram}
      background={<SolitaireGround />}
      groundDesign={solitaireGroundDesign}
      intro={solitaireTutorial.intro}
      recap={solitaireTutorial.rules.map((rule) => rule.label)}
      message={getMessage()}
      phase={shownProgress.phase}
      progress={progressRatio}
      progressStepCount={SOLITAIRE_TUTORIAL_PROGRESS_STEP_COUNT}
      finish={finish}
      renderBoard={renderBoard}
      onIntroEnd={handleIntroEnd}
      onRestart={handleRestart}
      renderHowToPlayDialog={(control) => (
        <SolitaireHowToPlayDialog {...control} />
      )}
      renderPhrase={(phrase) => <SolitaireCardText text={phrase} />}
      onRequestHint={
        solving && !guiding && !guidedMoveShowing && !hintShown
          ? handleRequestHint
          : null
      }
      onClose={handleClose}
    />
  );
}

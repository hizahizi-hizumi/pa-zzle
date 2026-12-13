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
import pictogramSvg from "@/games/solitaire/assets/pictogram.svg?raw";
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
import { SolitaireBoard } from "@/games/solitaire/ui/board/SolitaireBoard";
import { SolitaireCardText } from "@/games/solitaire/ui/SolitaireCardText";
import { SolitaireGround } from "@/games/solitaire/ui/SolitaireGround";
import { SolitaireHowToPlayDialog } from "@/games/solitaire/ui/SolitaireHowToPlayDialog";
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
  /** ゲームのホームから開いたときに渡す。 */
  playStart?: TutorialPlayStart;
  /** 開いたときの進行。渡さなければ入口から始める。閉じる・もう一度では、渡した進行によらず始めからにする。 */
  initialProgress?: SolitaireTutorialProgress;
  onClose: () => void;
};

type SolitaireTutorialProgress = TutorialProgress<
  SolitaireTutorialRuleId,
  SolitaireTutorialBoardState
>;

const goalState = solitaireTutorial.goal().state;

/** 解けた盤面の演出の間を完成演出として、完成の音を鳴らす。 */
const gameProgressByPhase = {
  intro: "playing",
  playing: "playing",
  solved: "clearing",
  completed: "result",
} as const satisfies Record<SolitaireTutorialProgress["phase"], GameProgress>;

/** 本番の盤面と同じく、札を動かして見せられるか。 */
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

/** 印で囲む範囲。列は、囲む札の一番奥の札から一番手前の札まで。札の無い山は、札を置く跡。 */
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

/**
 * 次に押す山の印。札（並びなら並び全体）の縁に沿う輪郭と、押すしぐさの指を重ねる。
 * 列の指は手前の札のすぐ下の卓の上に置く。上の段（山札・捨て札・組札）の下には列の札があるので、上の段の指は札の中に置く。
 */
function renderMark(
  geometry: SolitaireBoardGeometry,
  state: SolitaireState,
  mark: SolitaireTutorialMark,
  recallId: number | null,
) {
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
        ...getMarkBox(geometry, state, mark),
        borderRadius: geometry.cardWidth * 0.1,
      }}
    >
      <TutorialCue
        kind="pointer"
        recallId={recallId}
        placement={mark.pile.pile === "column" ? "below" : "center"}
      />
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
  // 札を動かして見せている間に、一言と進み具合を留めておく、動かす前の進行。
  // 一言と進み具合が実際の動きより先に替わらないよう、札が着いてから替える。
  const [progressBeforeMove, setProgressBeforeMove] =
    useState<SolitaireTutorialProgress | null>(null);
  // 手を打ってから、その手の札が動き始めるまでの間か。盤面は、前の操作の動き（移した札や、当てて戻した札）の後始末でも
  // 動き終えたと知らせるので、打った手の札が動き始める前に届いた知らせでは、留めた一言と進み具合を戻さない。
  const awaitingCardMotionRef = useRef(false);
  // 手を離した後に「ヒント」で示している手と、示したときの進行。手を打つか、ほかの札を選ぶまで示しておく。
  const [hint, setHint] = useState<{
    move: SolitaireMove;
    requestedProgress: SolitaireTutorialProgress;
  } | null>(null);
  // 手を引いている間に、手順に無い山を押したときの進行と、押した山。押したときは、今の手順で何をするかの一言で返す。
  const [offStep, setOffStep] = useState<{
    progress: SolitaireTutorialProgress;
    pile: SolitairePile;
  } | null>(null);
  // 操作の `id` は、もう一度始めても本番の効果音が同じ知らせとみなさないよう、開いている間ずっと増やす。
  const nextOperationIdRef = useRef(1);
  // 手を引いている間に、印の無い山を押されたら、押されるたびに印の線を短く濃くして戻す。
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
  // 手を引いている間は、札が着くまで次の手を受け付けず、どの手順の一言も必ず見せる。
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

  // ルールに合わない手のわけの一言を出しているか。印の線を濃くし直したときと、違反の後に「ヒント」で印を出したときは、
  // 違反の一言を下げて、手順の一言か、残りを運ぶ一言に戻す。
  const violationShown =
    progress.violated &&
    recallId === null &&
    !(hint?.requestedProgress === progress && mark !== null);

  useSolitaireSoundEffects(
    operation,
    gameProgressByPhase[progress.phase],
    boardState.selectedSource,
  );

  // 手を離した後は、自分で解いている間に割り込まないよう、手がかりは求められたときだけ見せる。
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
      // 打った手は、それまでのルールに合わない手を直した手なので、動かす間に前の違反の一言を残さない。
      setProgressBeforeMove((held) => held ?? { ...progress, violated: false });
      awaitingCardMotionRef.current = true;
    }
    setOperation(createOperation(next, nextOperationIdRef.current++));
  }

  function reset(): void {
    awaitingCardMotionRef.current = false;
    setHint(null);
    setOffStep(null);
    setProgressBeforeMove(null);
    setRecall(null);
    setOperation(null);
    setProgress(startTutorial(solitaireTutorial));
  }

  // ゴールはもう見せたので、入口を通さずに最初の手順から始める。
  function handleRestart(): void {
    reset();
    setProgress(finishTutorialIntro);
  }

  // 終えたかどうかは残さないので、閉じたら次に開いたとき入口から始まるようにする。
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

  /** `shown` の進行で出す一言。 */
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

  /** 入口ではゴールの盤面を見せ、始めるときに、ゴールの盤面を薄くしながら始めの盤面に替える。 */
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
      pictogramSvg={pictogramSvg}
      background={<SolitaireGround />}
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
        // 読みの手順を終えた手の札が着くまでは、まだ手を引いている間の一言を見せているので、「ヒント」も出さない。
        solving && !guiding && !guidedMoveShowing && !hintShown
          ? handleRequestHint
          : null
      }
      onClose={handleClose}
    />
  );
}

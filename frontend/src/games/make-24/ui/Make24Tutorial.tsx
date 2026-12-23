import { type KeyboardEvent, useCallback, useEffect, useState } from "react";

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
import {
  type Make24Selection,
  selectUndoneMake24Card,
} from "@/games/make-24/play/press";
import { make24Operators } from "@/games/make-24/puzzle/operator";
import { isLastMake24CardLeft } from "@/games/make-24/puzzle/rules";
import type {
  Make24Combination,
  Make24CombinationResult,
} from "@/games/make-24/puzzle/transitions";
import {
  getMake24TutorialProgressRatio,
  MAKE_24_TUTORIAL_PROGRESS_STEP_COUNT,
  type Make24TutorialBoardState,
  type Make24TutorialRuleId,
  type Make24TutorialSituation,
  make24Tutorial,
  make24TutorialLastCombination,
  mustUndoMake24Tutorial,
} from "@/games/make-24/tutorial/tutorial";
import { MAKE_24_BOARD_HEIGHT } from "@/games/make-24/ui/board/board-geometry";
import { CLEAR_GOLD_START_MS } from "@/games/make-24/ui/board/clear/clear-timing";
import { Make24ClearAnimation } from "@/games/make-24/ui/board/clear/Make24ClearAnimation";
import { KeyTargetOverlay } from "@/games/make-24/ui/board/KeyTargetOverlay";
import {
  MAKE_24_UNDO_KEY,
  type Make24KeyTarget,
} from "@/games/make-24/ui/board/keyboard-input";
import { Make24Board } from "@/games/make-24/ui/board/Make24Board";
import { Make24UndoPad } from "@/games/make-24/ui/board/Make24UndoPad";
import { findMake24NextTarget } from "@/games/make-24/ui/board/next-target";
import { useMake24BoardInput } from "@/games/make-24/ui/board/use-make-24-board-input";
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

/** できた数を読んでから、次の一言と印へ替える。 */
const RESULT_HOLD_MS = 900;

type Make24TutorialProgress = TutorialProgress<
  Make24TutorialRuleId,
  Make24TutorialBoardState
>;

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

const goalCards = make24Tutorial.goal().cards;

function isSameTarget(left: Make24KeyTarget, right: Make24KeyTarget): boolean {
  return left.kind === right.kind && left.index === right.index;
}

/** 24の手は掛け算なので、どちらの数から押し始めていても続きを示す。 */
function findHintTarget(
  selection: Make24Selection | null,
): Make24KeyTarget | null {
  const { firstIndex, operator, secondIndex } = make24TutorialLastCombination;
  const startsFromSecond = selection?.cardIndex === secondIndex;
  return findMake24NextTarget(
    startsFromSecond
      ? { firstIndex: secondIndex, operator, secondIndex: firstIndex }
      : make24TutorialLastCombination,
    selection,
  );
}

/** 記号と押す順を選ばせる手順で、使う2つの数のうち、まだ選んでいない数。 */
function listCandidateTargets(
  { step }: Make24TutorialSituation,
  selection: Make24Selection | null,
): Make24KeyTarget[] {
  return step?.kind === "search"
    ? [step.combination.firstIndex, step.combination.secondIndex]
        .filter((index) => index !== selection?.cardIndex)
        .map((index) => ({ kind: "card", index }))
    : [];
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
    acknowledgedCardIndex: number | null;
  } | null>(null);
  const [hintRequestedProgress, setHintRequestedProgress] =
    useState<Make24TutorialProgress | null>(null);
  const [recallId, setRecallId] = useState<number | null>(null);
  const { boardState, phase } = progress;
  const playing = phase === "playing";
  const solved = phase === "solved" || phase === "completed";
  const situation = getTutorialSituation(make24Tutorial, progress);
  const { step } = situation;
  const mustUndo = playing && mustUndoMake24Tutorial(situation, boardState);
  const holding = resultHold !== null;
  const shownProgress = resultHold?.before ?? progress;

  useEffect(() => {
    if (!open || resultHold === null) {
      return;
    }
    const clearing = phase === "solved";
    const timer = window.setTimeout(
      () => setResultHold(null),
      clearing
        ? prefersReducedMotion()
          ? 0
          : CLEAR_GOLD_START_MS
        : RESULT_HOLD_MS,
    );
    return () => window.clearTimeout(timer);
  }, [open, resultHold, phase]);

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
      acknowledgedCardIndex:
        next.stepIndex === progress.stepIndex ? null : combination.secondIndex,
    });
    return { status: "combined", cards: next.boardState.cards };
  }

  const input = useMake24BoardInput(boardState.cards, combine);
  const { selection } = input;
  const guidedTarget =
    playing && step?.kind === "guided"
      ? findMake24NextTarget(step.combination, selection)
      : null;
  const hintTarget =
    hintRequestedProgress === progress ? findHintTarget(selection) : null;
  const pointedTarget = guidedTarget ?? hintTarget;
  const candidateTargets =
    playing && !mustUndo ? listCandidateTargets(situation, selection) : [];

  useMake24SoundEffects(input.operation, soundProgressByPhase[phase]);

  /** 押す所が決まっている間は、ほかの所を押しても盤面を変えず、印を濃くし直す。 */
  function press(target: Make24KeyTarget, apply: () => void): void {
    if (mustUndo || (guidedTarget && !isSameTarget(guidedTarget, target))) {
      setRecallId((current) => (current ?? -1) + 1);
      return;
    }
    setRecallId(null);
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
    setResultHold(null);
    setProgress(next);
  }

  function handleKeyDown(event: KeyboardEvent): void {
    if (event.key === MAKE_24_UNDO_KEY && mustUndo) {
      event.preventDefault();
      undo();
    }
  }

  function restart(): void {
    input.reset();
    setHintRequestedProgress(null);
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
            <TutorialCue
              kind="acknowledgement"
              id={input.operation?.id ?? 0}
              ground="dark"
            />
          </KeyTargetOverlay>
        )
      );
    }
    return (
      <>
        {candidateTargets.map((target) => (
          <KeyTargetOverlay
            key={target.index}
            target={target}
            cardCount={cardCount}
          >
            <TutorialCue kind="mark" recallId={null} ground="light" />
          </KeyTargetOverlay>
        ))}
        {pointedTarget && (
          <KeyTargetOverlay target={pointedTarget} cardCount={cardCount}>
            <TutorialCue
              kind="pointer"
              placement="center"
              recallId={recallId}
              ground="light"
            />
          </KeyTargetOverlay>
        )}
      </>
    );
  }

  function renderBoard({
    scene,
    playing: scenePlaying,
    onSceneEnd,
  }: TutorialStageBoardIntro) {
    return (
      <div
        onKeyDown={handleKeyDown}
        className="flex items-end justify-between"
        style={{
          width: `min(100cqw, 100cqh * ${100 / MAKE_24_BOARD_HEIGHT} + ${UNDO_COLUMN_WIDTH_PX}px, 32rem)`,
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
            canUndo={mustUndo}
            onlyWayForward={playing && isLastMake24CardLeft(boardState.cards)}
            operation={input.operation}
            onUndo={undo}
          />
          {mustUndo && !holding && (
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
      recap={make24Tutorial.rules.map((rule) => rule.label)}
      message={getTutorialMessage(make24Tutorial, shownProgress, {
        entry: finish.entry,
        violationSettled: true,
      })}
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
        playing &&
        step === null &&
        !holding &&
        !mustUndo &&
        hintRequestedProgress !== progress
          ? () => setHintRequestedProgress(progress)
          : null
      }
      renderHowToPlayDialog={(control) => (
        <Make24HowToPlayDialog {...control} />
      )}
      onClose={handleClose}
    />
  );
}

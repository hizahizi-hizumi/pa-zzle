import { useCallback, useState } from "react";

import { TutorialCrossFadeIntroScene } from "@/components/TutorialCrossFadeIntroScene";
import {
  type TutorialFinish,
  TutorialOverlay,
  type TutorialPlayStart,
  type TutorialStageBoardIntro,
} from "@/components/TutorialOverlay";
import pictogramSvg from "@/games/make-24/assets/pictogram.svg?raw";
import { MAKE_24_DISPLAY_NAME } from "@/games/make-24/display-name";
import { selectUndoneMake24Card } from "@/games/make-24/play/press";
import type {
  Make24Combination,
  Make24CombinationResult,
} from "@/games/make-24/puzzle/transitions";
import {
  canUndoMake24Tutorial,
  getMake24TutorialProgressRatio,
  MAKE_24_TUTORIAL_PROGRESS_STEP_COUNT,
  type Make24TutorialBoardState,
  type Make24TutorialRuleId,
  make24Tutorial,
} from "@/games/make-24/tutorial/tutorial";
import { MAKE_24_BOARD_HEIGHT } from "@/games/make-24/ui/board/board-geometry";
import { Make24ClearAnimation } from "@/games/make-24/ui/board/clear/Make24ClearAnimation";
import { Make24Board } from "@/games/make-24/ui/board/Make24Board";
import { Make24UndoPad } from "@/games/make-24/ui/board/Make24UndoPad";
import { useMake24BoardInput } from "@/games/make-24/ui/board/use-make-24-board-input";
import { Make24Ground } from "@/games/make-24/ui/Make24Ground";
import { Make24HowToPlayDialog } from "@/games/make-24/ui/Make24HowToPlayDialog";
import { useMake24SoundEffects } from "@/games/make-24/ui/use-make-24-sound-effects";
import type { GameProgress } from "@/games/play";
import {
  completeTutorial,
  finishTutorialIntro,
  getTutorialMessage,
  performTutorialAction,
  startTutorial,
  type TutorialPhase,
  type TutorialProgress,
} from "@/games/tutorial";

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

export function Make24Tutorial({
  open,
  playStart,
  initialProgress,
  onClose,
}: Make24TutorialProps) {
  const [progress, setProgress] = useState<Make24TutorialProgress>(
    () => initialProgress ?? startTutorial(make24Tutorial),
  );
  const { boardState, phase } = progress;
  const solved = phase === "solved" || phase === "completed";

  const handleClearAnimationComplete = useCallback(() => {
    setProgress(completeTutorial);
  }, []);

  function combine(combination: Make24Combination): Make24CombinationResult {
    const next = performTutorialAction(make24Tutorial, progress, {
      type: "combine",
      combination,
    });
    setProgress(next);
    return next === progress
      ? { status: "ignored" }
      : { status: "combined", cards: next.boardState.cards };
  }

  const input = useMake24BoardInput(boardState.cards, combine);

  useMake24SoundEffects(input.operation, soundProgressByPhase[phase]);

  function undo(): void {
    const next = performTutorialAction(make24Tutorial, progress, {
      type: "undo",
    });
    input.reset(
      selectUndoneMake24Card(boardState.cards, next.boardState.cards),
    );
    setProgress(next);
  }

  function restart(): void {
    input.reset();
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

  function renderBoard({
    scene,
    playing,
    onSceneEnd,
  }: TutorialStageBoardIntro) {
    return (
      <div
        className="flex flex-col items-center gap-2"
        style={{
          width: `min(100cqw, (100cqh - 4rem) * ${100 / MAKE_24_BOARD_HEIGHT}, 28rem)`,
        }}
      >
        <Make24ClearAnimation
          active={phase === "solved"}
          onComplete={handleClearAnimationComplete}
        >
          <TutorialCrossFadeIntroScene
            scene={scene}
            playing={playing}
            onSceneEnd={onSceneEnd}
          >
            {(showsGoal) => (
              <Make24Board
                cards={showsGoal ? goalCards : boardState.cards}
                selection={showsGoal ? null : input.selection}
                operation={showsGoal ? null : input.operation}
                completed={showsGoal || solved}
                interactionDisabled={phase !== "playing"}
                onPressCard={input.pressCard}
                onPressOperator={input.pressOperator}
              />
            )}
          </TutorialCrossFadeIntroScene>
        </Make24ClearAnimation>
        <div className="flex h-12 items-center">
          {phase === "playing" && canUndoMake24Tutorial(boardState) && (
            <Make24UndoPad
              canUndo
              onlyWayForward={progress.violated}
              operation={input.operation}
              onUndo={undo}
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
      message={getTutorialMessage(make24Tutorial, progress, {
        entry: finish.entry,
        violationSettled: true,
      })}
      phase={phase}
      progress={getMake24TutorialProgressRatio(boardState)}
      progressStepCount={MAKE_24_TUTORIAL_PROGRESS_STEP_COUNT}
      finish={finish}
      renderBoard={renderBoard}
      onIntroEnd={() => setProgress(finishTutorialIntro)}
      onRestart={handleRestart}
      renderHowToPlayDialog={(control) => (
        <Make24HowToPlayDialog {...control} />
      )}
      onClose={handleClose}
    />
  );
}

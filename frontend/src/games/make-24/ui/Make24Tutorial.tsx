import { useCallback, useState } from "react";

import { TutorialCrossFadeIntroScene } from "@/components/TutorialCrossFadeIntroScene";
import {
  type TutorialFinish,
  TutorialOverlay,
  type TutorialPlayStart,
  type TutorialStageBoardIntro,
} from "@/components/TutorialOverlay";
import { UndoButton } from "@/components/UndoButton";
import pictogramSvg from "@/games/make-24/assets/pictogram.svg?raw";
import { MAKE_24_DISPLAY_NAME } from "@/games/make-24/display-name";
import {
  type Make24Selection,
  pressMake24Card,
  pressMake24Operator,
  selectCombinedMake24Card,
} from "@/games/make-24/play/selection";
import type { Make24Operator } from "@/games/make-24/puzzle/operator";
import {
  canUndoMake24Tutorial,
  getMake24TutorialProgressRatio,
  MAKE_24_TUTORIAL_PROGRESS_STEP_COUNT,
  type Make24TutorialAction,
  type Make24TutorialBoardState,
  type Make24TutorialRuleId,
  make24Tutorial,
} from "@/games/make-24/tutorial/tutorial";
import { Make24ClearAnimation } from "@/games/make-24/ui/board/clear/Make24ClearAnimation";
import {
  MAKE_24_OPERATOR_ROW_HEIGHT,
  Make24Board,
} from "@/games/make-24/ui/board/Make24Board";
import { Make24Ground } from "@/games/make-24/ui/Make24Ground";
import { Make24HowToPlayDialog } from "@/games/make-24/ui/Make24HowToPlayDialog";
import {
  completeTutorial,
  finishTutorialIntro,
  getTutorialMessage,
  performTutorialAction,
  startTutorial,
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
  const [selection, setSelection] = useState<Make24Selection | null>(null);
  const { boardState, phase } = progress;
  const solved = phase === "solved" || phase === "completed";

  const handleClearAnimationComplete = useCallback(() => {
    setProgress(completeTutorial);
  }, []);

  function perform(action: Make24TutorialAction): void {
    const next = performTutorialAction(make24Tutorial, progress, action);
    setProgress(next);
    setSelection(
      next !== progress && action.type === "combine"
        ? selectCombinedMake24Card(
            next.boardState.cards,
            action.combination.secondIndex,
          )
        : null,
    );
  }

  function handlePressCard(cardIndex: number): void {
    const press = pressMake24Card(boardState.cards, selection, cardIndex);
    if (press.type === "combine") {
      perform({ type: "combine", combination: press.combination });
    } else {
      setSelection(press.selection);
    }
  }

  function handlePressOperator(operator: Make24Operator): void {
    setSelection(pressMake24Operator(selection, operator));
  }

  function restart(): void {
    setSelection(null);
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
          width: `min(100cqw, 100cqh - ${MAKE_24_OPERATOR_ROW_HEIGHT} - 3.5rem, 28rem)`,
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
                selection={showsGoal ? null : selection}
                operation={null}
                completed={showsGoal || solved}
                interactionDisabled={phase !== "playing"}
                onPressCard={handlePressCard}
                onPressOperator={handlePressOperator}
              />
            )}
          </TutorialCrossFadeIntroScene>
        </Make24ClearAnimation>
        <div className="flex h-12 items-center">
          {phase === "playing" && canUndoMake24Tutorial(boardState) && (
            <UndoButton
              disabled={false}
              onUndo={() => perform({ type: "undo" })}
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

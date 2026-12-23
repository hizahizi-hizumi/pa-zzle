import { type ReactNode, useCallback, useRef, useState } from "react";

import { TutorialCrossFadeIntroScene } from "@/components/TutorialCrossFadeIntroScene";
import { TutorialCue } from "@/components/TutorialCue";
import {
  type TutorialFinish,
  TutorialOverlay,
  type TutorialPlayStart,
  type TutorialStageBoardIntro,
} from "@/components/TutorialOverlay";
import type { GameProgress } from "@/games/play";
import pictogramSvg from "@/games/shikaku/assets/pictogram.svg?raw";
import { SHIKAKU_DISPLAY_NAME } from "@/games/shikaku/display-name";
import type { ShikakuOperation } from "@/games/shikaku/play/use-shikaku-play";
import type { ShikakuRectangle } from "@/games/shikaku/puzzle/board";
import {
  getShikakuTutorialProgressRatio,
  SHIKAKU_TUTORIAL_PROGRESS_STEP_COUNT,
  type ShikakuTutorialAction,
  type ShikakuTutorialBoardState,
  type ShikakuTutorialRuleId,
  shikakuTutorial,
  shikakuTutorialBoard,
} from "@/games/shikaku/tutorial/tutorial";
import { listShikakuClearSteps } from "@/games/shikaku/ui/board/clear/clear-steps";
import { ShikakuClearAnimation } from "@/games/shikaku/ui/board/clear/ShikakuClearAnimation";
import { ShikakuBoard } from "@/games/shikaku/ui/board/ShikakuBoard";
import { ShikakuGround } from "@/games/shikaku/ui/ShikakuGround";
import { ShikakuHowToPlayDialog } from "@/games/shikaku/ui/ShikakuHowToPlayDialog";
import { useShikakuSoundEffects } from "@/games/shikaku/ui/use-shikaku-sound-effects";
import {
  completeTutorial,
  finishTutorialIntro,
  getCurrentTutorialStep,
  getTutorialMessage,
  performTutorialAction,
  startTutorial,
  type TutorialPhase,
  type TutorialProgress,
} from "@/games/tutorial";

type ShikakuTutorialProgress = TutorialProgress<
  ShikakuTutorialRuleId,
  ShikakuTutorialBoardState
>;

type ShikakuTutorialProps = {
  open: boolean;
  playStart?: TutorialPlayStart;
  initialProgress?: ShikakuTutorialProgress;
  onClose: () => void;
};

const { rectangles: goalRectangles } = shikakuTutorial.goal();

const soundProgressByPhase = {
  intro: "playing",
  playing: "playing",
  solved: "clearing",
  completed: "result",
} as const satisfies Record<TutorialPhase, GameProgress>;

function renderCornerCues({
  top,
  left,
  height,
  width,
}: ShikakuRectangle): Map<number, ReactNode> {
  const { columns } = shikakuTutorialBoard;
  const startCellIndex = top * columns + left;
  const endCellIndex = (top + height - 1) * columns + left + width - 1;
  return new Map(
    [startCellIndex, endCellIndex].map((cellIndex) => [
      cellIndex,
      <span
        key={cellIndex}
        aria-hidden="true"
        className="pointer-events-none absolute inset-1"
      >
        <TutorialCue kind="mark" recallId={null} ground="dark" />
      </span>,
    ]),
  );
}

export function ShikakuTutorial({
  open,
  playStart,
  initialProgress,
  onClose,
}: ShikakuTutorialProps) {
  const [progress, setProgress] = useState<ShikakuTutorialProgress>(
    () => initialProgress ?? startTutorial(shikakuTutorial),
  );
  const { boardState, phase } = progress;
  const [operation, setOperation] = useState<ShikakuOperation | null>(null);
  const operationIdRef = useRef(0);
  const { stepCount } = listShikakuClearSteps(boardState.rectangles);
  const { playDraftSound } = useShikakuSoundEffects(
    operation,
    soundProgressByPhase[phase],
    stepCount,
  );
  const step =
    phase === "playing"
      ? getCurrentTutorialStep(shikakuTutorial, progress)
      : null;

  const handleClearAnimationComplete = useCallback(() => {
    setProgress(completeTutorial);
  }, []);

  function perform(action: ShikakuTutorialAction): void {
    const next = performTutorialAction(shikakuTutorial, progress, action);
    if (next === progress) {
      return;
    }
    operationIdRef.current += 1;
    setOperation({
      id: operationIdRef.current,
      type: action.type === "draw" ? "drawn" : "removed",
      rectangle:
        action.type === "draw"
          ? (next.boardState.rectangles.at(-1) ?? null)
          : null,
    });
    setProgress(next);
  }

  function handleIntroEnd(): void {
    setProgress(finishTutorialIntro);
  }

  function handleRestart(): void {
    setProgress(finishTutorialIntro(startTutorial(shikakuTutorial)));
  }

  function handleClose(): void {
    setProgress(startTutorial(shikakuTutorial));
    onClose();
  }

  const finish: TutorialFinish = playStart
    ? {
        entry: "home",
        difficulty: playStart.difficulty,
        onStartPlay() {
          setProgress(startTutorial(shikakuTutorial));
          playStart.onStart();
        },
      }
    : { entry: "play", onReturnToPlay: handleClose };

  function renderBoard({
    scene,
    playing: introPlaying,
    onSceneEnd,
  }: TutorialStageBoardIntro) {
    return (
      <div className="aspect-square w-[min(100cqw,100cqh,28rem)] p-5">
        <ShikakuClearAnimation
          active={phase === "solved"}
          stepCount={stepCount}
          onComplete={handleClearAnimationComplete}
        >
          <TutorialCrossFadeIntroScene
            scene={scene}
            playing={introPlaying}
            onSceneEnd={onSceneEnd}
          >
            {(showsGoal) => (
              <ShikakuBoard
                board={shikakuTutorialBoard}
                rectangles={showsGoal ? goalRectangles : boardState.rectangles}
                completed={
                  showsGoal || phase === "solved" || phase === "completed"
                }
                interactionDisabled={phase !== "playing"}
                cellOverlays={step ? renderCornerCues(step.target) : undefined}
                onDrawRectangle={(rectangle) =>
                  perform({ type: "draw", rectangle })
                }
                onRemoveRectangle={(cellIndex) =>
                  perform({ type: "remove", cellIndex })
                }
                onDraftResize={playDraftSound}
              />
            )}
          </TutorialCrossFadeIntroScene>
        </ShikakuClearAnimation>
      </div>
    );
  }

  return (
    <TutorialOverlay
      presentation="stage"
      open={open}
      title={SHIKAKU_DISPLAY_NAME}
      pictogramSvg={pictogramSvg}
      background={<ShikakuGround />}
      intro={shikakuTutorial.intro}
      recap={shikakuTutorial.rules.map((rule) => rule.label)}
      message={getTutorialMessage(shikakuTutorial, progress, {
        entry: finish.entry,
        violationSettled: true,
      })}
      phase={phase}
      progress={getShikakuTutorialProgressRatio(boardState)}
      progressStepCount={SHIKAKU_TUTORIAL_PROGRESS_STEP_COUNT}
      finish={finish}
      renderBoard={renderBoard}
      onIntroEnd={handleIntroEnd}
      onRestart={handleRestart}
      renderHowToPlayDialog={(control) => (
        <ShikakuHowToPlayDialog {...control} />
      )}
      onClose={handleClose}
    />
  );
}

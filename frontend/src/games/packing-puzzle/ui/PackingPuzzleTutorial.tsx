import { type ReactNode, useCallback, useRef, useState } from "react";

import { TutorialCrossFadeIntroScene } from "@/components/TutorialCrossFadeIntroScene";
import { TutorialCue } from "@/components/TutorialCue";
import {
  type TutorialFinish,
  TutorialOverlay,
  type TutorialPlayStart,
  type TutorialStageBoardIntro,
} from "@/components/TutorialOverlay";
import pictogramSvg from "@/games/packing-puzzle/assets/pictogram.svg?raw";
import { PACKING_PUZZLE_DISPLAY_NAME } from "@/games/packing-puzzle/display-name";
import type { PackingPuzzleState } from "@/games/packing-puzzle/puzzle/board";
import type { PackingPuzzleCell } from "@/games/packing-puzzle/puzzle/shape";
import {
  getPackingPuzzleTutorialProgressRatio,
  isPackingPuzzleTutorialOffStepDrop,
  listPackingPuzzleTutorialTargetCells,
  PACKING_PUZZLE_TUTORIAL_PROGRESS_STEP_COUNT,
  type PackingPuzzleTutorialAction,
  type PackingPuzzleTutorialRuleId,
  packingPuzzleTutorial,
  packingPuzzleTutorialBoard,
} from "@/games/packing-puzzle/tutorial/tutorial";
import { PackingPuzzleClearAnimation } from "@/games/packing-puzzle/ui/board/clear/PackingPuzzleClearAnimation";
import { PackingPuzzleBoard } from "@/games/packing-puzzle/ui/board/PackingPuzzleBoard";
import { PackingPuzzleGround } from "@/games/packing-puzzle/ui/PackingPuzzleGround";
import { PackingPuzzleHowToPlayDialog } from "@/games/packing-puzzle/ui/PackingPuzzleHowToPlayDialog";
import {
  completeTutorial,
  finishTutorialIntro,
  getTutorialMessage,
  getTutorialSituation,
  performTutorialAction,
  startTutorial,
  type TutorialProgress,
} from "@/games/tutorial";

type PackingPuzzleTutorialProgress = TutorialProgress<
  PackingPuzzleTutorialRuleId,
  PackingPuzzleState
>;

type PackingPuzzleTutorialProps = {
  open: boolean;
  playStart?: TutorialPlayStart;
  initialProgress?: PackingPuzzleTutorialProgress;
  onClose: () => void;
};

type Rejection = {
  /** 続けて外れた手にも応え直すよう、そのたびに増やす。 */
  id: number;
  offStep: boolean;
  progress: PackingPuzzleTutorialProgress;
};

const goalState = packingPuzzleTutorial.goal();

export function PackingPuzzleTutorial({
  open,
  playStart,
  initialProgress,
  onClose,
}: PackingPuzzleTutorialProps) {
  const [progress, setProgress] = useState<PackingPuzzleTutorialProgress>(
    () => initialProgress ?? startTutorial(packingPuzzleTutorial),
  );
  const [rejection, setRejection] = useState<Rejection | null>(null);
  const rejectionIdRef = useRef(0);

  const situation = getTutorialSituation(packingPuzzleTutorial, progress);
  const { step } = situation;
  const playing = progress.phase === "playing";
  const currentRejection = rejection?.progress === progress ? rejection : null;

  const handleClearAnimationComplete = useCallback(() => {
    setProgress(completeTutorial);
  }, []);

  function perform(action: PackingPuzzleTutorialAction): void {
    if (!playing) {
      return;
    }
    const next = performTutorialAction(packingPuzzleTutorial, progress, action);
    if (next !== progress) {
      setRejection(null);
      setProgress(next);
      return;
    }
    if (step !== null) {
      rejectionIdRef.current += 1;
      setRejection({
        id: rejectionIdRef.current,
        offStep: isPackingPuzzleTutorialOffStepDrop(
          situation,
          progress.boardState,
          action,
        ),
        progress,
      });
    }
  }

  function handleTapPiece(pieceIndex: number): void {
    perform({ type: "tap", pieceIndex });
  }

  function handleDropPiece(
    pieceIndex: number,
    position: PackingPuzzleCell,
  ): void {
    perform({ type: "drop", pieceIndex, position });
  }

  function restart(): void {
    setRejection(null);
    setProgress(startTutorial(packingPuzzleTutorial));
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

  function renderPieceOverlays(): ReadonlyMap<number, ReactNode> {
    return !playing || step === null || !step.marked
      ? new Map()
      : new Map([
          [
            step.pieceIndex,
            <TutorialCue
              key="pointer"
              kind="pointer"
              placement="center"
              recallId={currentRejection?.id ?? null}
              ground="light"
            />,
          ],
        ]);
  }

  function renderBoard({
    scene,
    playing: introPlaying,
    onSceneEnd,
  }: TutorialStageBoardIntro) {
    return (
      <div className="h-[min(100cqh,36rem)] w-[min(100cqw,28rem)] py-2">
        <PackingPuzzleClearAnimation
          active={progress.phase === "solved"}
          onComplete={handleClearAnimationComplete}
        >
          <TutorialCrossFadeIntroScene
            scene={scene}
            playing={introPlaying}
            onSceneEnd={onSceneEnd}
          >
            {(showsGoal) => (
              <PackingPuzzleBoard
                board={packingPuzzleTutorialBoard}
                puzzleState={showsGoal ? goalState : progress.boardState}
                interactionDisabled={!playing}
                markedCells={
                  playing && !showsGoal
                    ? listPackingPuzzleTutorialTargetCells(situation)
                    : undefined
                }
                renderCellMark={() => (
                  <TutorialCue
                    kind="mark"
                    recallId={currentRejection?.id ?? null}
                    ground="light"
                  />
                )}
                pieceOverlays={showsGoal ? undefined : renderPieceOverlays()}
                onTapPiece={handleTapPiece}
                onDropPiece={handleDropPiece}
              />
            )}
          </TutorialCrossFadeIntroScene>
        </PackingPuzzleClearAnimation>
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
  const offStepMessage = currentRejection?.offStep
    ? (step?.offStepMessage ?? null)
    : null;

  return (
    <TutorialOverlay
      presentation="stage"
      open={open}
      title={PACKING_PUZZLE_DISPLAY_NAME}
      pictogramSvg={pictogramSvg}
      background={<PackingPuzzleGround />}
      intro={packingPuzzleTutorial.intro}
      recap={packingPuzzleTutorial.rules.map((rule) => rule.label)}
      message={
        offStepMessage ??
        getTutorialMessage(packingPuzzleTutorial, progress, {
          entry: finish.entry,
          violationSettled: true,
        })
      }
      phase={progress.phase}
      progress={getPackingPuzzleTutorialProgressRatio(progress.boardState)}
      progressStepCount={PACKING_PUZZLE_TUTORIAL_PROGRESS_STEP_COUNT}
      finish={finish}
      renderBoard={renderBoard}
      onIntroEnd={() => setProgress(finishTutorialIntro)}
      onRestart={handleRestart}
      renderHowToPlayDialog={(control) => (
        <PackingPuzzleHowToPlayDialog {...control} />
      )}
      onClose={handleClose}
    />
  );
}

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
import {
  describePackingPuzzleOperation,
  type PackingPuzzleOperation,
} from "@/games/packing-puzzle/play/operation";
import type { PackingPuzzleCell } from "@/games/packing-puzzle/puzzle/shape";
import {
  findPackingPuzzleTutorialHint,
  getPackingPuzzleTutorialCue,
  getPackingPuzzleTutorialProgressRatio,
  isPackingPuzzleTutorialOffStepDrop,
  PACKING_PUZZLE_TUTORIAL_PROGRESS_STEP_COUNT,
  type PackingPuzzleTutorialAction,
  type PackingPuzzleTutorialBoardState,
  type PackingPuzzleTutorialRuleId,
  packingPuzzleTutorial,
  packingPuzzleTutorialBoard,
} from "@/games/packing-puzzle/tutorial/tutorial";
import { useLidClosing } from "@/games/packing-puzzle/ui/board/clear/use-lid-closing";
import { PackingPuzzleBoard } from "@/games/packing-puzzle/ui/board/PackingPuzzleBoard";
import { PackingPuzzleGround } from "@/games/packing-puzzle/ui/PackingPuzzleGround";
import { PackingPuzzleHowToPlayDialog } from "@/games/packing-puzzle/ui/PackingPuzzleHowToPlayDialog";
import { usePackingPuzzleSoundEffects } from "@/games/packing-puzzle/ui/use-packing-puzzle-sound-effects";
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

type PackingPuzzleTutorialProgress = TutorialProgress<
  PackingPuzzleTutorialRuleId,
  PackingPuzzleTutorialBoardState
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

const { puzzleState: goalState } = packingPuzzleTutorial.goal();

const soundProgressByPhase = {
  intro: "playing",
  playing: "playing",
  solved: "clearing",
  completed: "result",
} as const satisfies Record<TutorialPhase, GameProgress>;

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
  const [hintedProgress, setHintedProgress] =
    useState<PackingPuzzleTutorialProgress | null>(null);
  const [operation, setOperation] = useState<PackingPuzzleOperation | null>(
    null,
  );
  const operationIdRef = useRef(0);

  const situation = getTutorialSituation(packingPuzzleTutorial, progress);
  const { step } = situation;
  const playing = progress.phase === "playing";
  const currentRejection = rejection?.progress === progress ? rejection : null;
  const hintRequestable = playing && step === null;
  const hint =
    hintRequestable && hintedProgress === progress
      ? findPackingPuzzleTutorialHint(progress.boardState)
      : null;
  const cue = hint ?? getPackingPuzzleTutorialCue(situation);

  const handleClearAnimationComplete = useCallback(() => {
    setProgress(completeTutorial);
  }, []);
  usePackingPuzzleSoundEffects(operation, soundProgressByPhase[progress.phase]);
  const lidClosing = useLidClosing(
    progress.phase === "solved",
    handleClearAnimationComplete,
  );

  function perform(action: PackingPuzzleTutorialAction): void {
    if (!playing) {
      return;
    }
    const next = performTutorialAction(packingPuzzleTutorial, progress, action);
    const detail = describePackingPuzzleOperation(
      packingPuzzleTutorialBoard,
      progress.boardState.puzzleState,
      action,
    );
    // 手順に合わない操作は盤面を変えないので、盤面が変わったか、置けない所で離したときだけ反応を返す。
    if (detail !== null && (next !== progress || detail.type === "rejected")) {
      operationIdRef.current += 1;
      setOperation({ ...detail, id: operationIdRef.current });
    }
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
    position: PackingPuzzleCell | null,
  ): void {
    perform({ type: "drop", pieceIndex, position });
  }

  function restart(): void {
    setRejection(null);
    setOperation(null);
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
    return !playing || cue.pieceIndex === null
      ? new Map()
      : new Map([
          [
            cue.pieceIndex,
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
        <TutorialCrossFadeIntroScene
          scene={scene}
          playing={introPlaying}
          onSceneEnd={onSceneEnd}
        >
          {(showsGoal) => (
            <PackingPuzzleBoard
              board={packingPuzzleTutorialBoard}
              puzzleState={
                showsGoal ? goalState : progress.boardState.puzzleState
              }
              operation={showsGoal ? null : operation}
              interactionDisabled={!playing}
              lid={
                progress.phase === "completed"
                  ? "closed"
                  : lidClosing
                    ? "closing"
                    : "open"
              }
              markedCells={playing && !showsGoal ? cue.cells : undefined}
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
        hint?.message ??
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
      onRequestHint={
        hintRequestable && hint === null
          ? () => setHintedProgress(progress)
          : null
      }
      renderHowToPlayDialog={(control) => (
        <PackingPuzzleHowToPlayDialog {...control} />
      )}
      onClose={handleClose}
    />
  );
}

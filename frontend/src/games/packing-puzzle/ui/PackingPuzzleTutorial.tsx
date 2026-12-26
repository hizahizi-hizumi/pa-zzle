import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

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
  describePackingPuzzleTutorialOffStep,
  findPackingPuzzleTutorialHint,
  getPackingPuzzleTutorialProgressRatio,
  guidePackingPuzzleTutorialStep,
  PACKING_PUZZLE_TUTORIAL_PROGRESS_STEP_COUNT,
  type PackingPuzzleTutorialAction,
  type PackingPuzzleTutorialBoardState,
  type PackingPuzzleTutorialGuide,
  type PackingPuzzleTutorialRuleId,
  packingPuzzleTutorial,
  packingPuzzleTutorialBoard,
} from "@/games/packing-puzzle/tutorial/tutorial";
import { useLidClosing } from "@/games/packing-puzzle/ui/board/clear/use-lid-closing";
import { PackingPuzzleBoard } from "@/games/packing-puzzle/ui/board/PackingPuzzleBoard";
import { PackingPuzzleGround } from "@/games/packing-puzzle/ui/PackingPuzzleGround";
import { PackingPuzzleHowToPlayDialog } from "@/games/packing-puzzle/ui/PackingPuzzleHowToPlayDialog";
import { CellSpotlight } from "@/games/packing-puzzle/ui/PackingPuzzleTutorial/CellSpotlight";
import { PieceCue } from "@/games/packing-puzzle/ui/PackingPuzzleTutorial/PieceCue";
import { packingPuzzleGroundDesign } from "@/games/packing-puzzle/ui/packing-puzzle-ground-design";
import { usePackingPuzzleSoundEffects } from "@/games/packing-puzzle/ui/use-packing-puzzle-sound-effects";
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

/** 受け付けなかった操作。 */
type OffStep = {
  /** 続けて外れた手にも応え直すよう、そのたびに増やす。 */
  id: number;
  progress: PackingPuzzleTutorialProgress;
  message: TutorialMessage;
};

/** 手順を終えた手で置いたピースや回した向きを見届けてから、次の一言と印へ替える。 */
const FINISHED_STEP_HOLD_MS = 700;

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
  // 持ち上げたピースを回すキーは、戻す・回すの2つの操作を続けて知らせるので、描き直す前でも最新の進み具合から進める。
  const latestProgressRef = useRef(progress);
  useLayoutEffect(() => {
    latestProgressRef.current = progress;
  }, [progress]);
  const [offStep, setOffStep] = useState<OffStep | null>(null);
  const offStepIdRef = useRef(0);
  const [hintedProgress, setHintedProgress] =
    useState<PackingPuzzleTutorialProgress | null>(null);
  const [finishedStep, setFinishedStep] = useState<{
    progress: PackingPuzzleTutorialProgress;
    previous: PackingPuzzleTutorialProgress;
  } | null>(null);
  const [holding, setHolding] = useState(false);
  const [operation, setOperation] = useState<PackingPuzzleOperation | null>(
    null,
  );
  const operationIdRef = useRef(0);

  const playing = progress.phase === "playing";
  const lingering = playing && finishedStep?.progress === progress;
  const shownProgress = lingering ? finishedStep.previous : progress;
  const { step } = getTutorialSituation(packingPuzzleTutorial, progress);
  const shownOffStep = offStep?.progress === progress ? offStep : null;
  const recallId = shownOffStep?.id ?? null;
  const hintRequestable = playing && !lingering && step === null;
  const guide = getGuide();
  const spotlitCells =
    !holding && guide !== null && guide.spotlitCells.length > 0
      ? guide.spotlitCells
      : null;

  const handleClearAnimationComplete = useCallback(() => {
    setProgress(completeTutorial);
  }, []);
  usePackingPuzzleSoundEffects(operation, soundProgressByPhase[progress.phase]);
  const handleHoldingChange = useCallback(
    (cancelHolding: (() => void) | null) => setHolding(cancelHolding !== null),
    [],
  );
  const lidClosing = useLidClosing(
    progress.phase === "solved",
    handleClearAnimationComplete,
  );

  useEffect(() => {
    if (!open || !lingering) {
      return;
    }
    const timer = window.setTimeout(
      () => setFinishedStep(null),
      FINISHED_STEP_HOLD_MS,
    );
    return () => window.clearTimeout(timer);
  }, [open, lingering]);

  function getGuide(): PackingPuzzleTutorialGuide | null {
    if (!playing) {
      return null;
    }
    if (lingering) {
      const finished = getTutorialSituation(
        packingPuzzleTutorial,
        shownProgress,
      ).step;
      // 回し終えた形を印と見比べられるよう、次の手順でも使う印は残し、指だけを片付ける。
      return finished?.kind === "rotate"
        ? {
            ...guidePackingPuzzleTutorialStep(finished, progress.boardState),
            pieceIndex: null,
          }
        : null;
    }
    if (step !== null) {
      return guidePackingPuzzleTutorialStep(step, progress.boardState);
    }
    return hintedProgress === progress
      ? findPackingPuzzleTutorialHint(progress.boardState)
      : null;
  }

  function getMessage(): TutorialMessage {
    const settledMessage = getTutorialMessage(
      packingPuzzleTutorial,
      shownProgress,
      { entry: finish.entry, violationSettled: !lingering },
    );
    // 重なった直後は、何に当たったかを先に言う。
    if (lingering || (progress.violated && recallId === null)) {
      return settledMessage;
    }
    if (guide !== null && guide.message !== null) {
      return guide.message;
    }
    return shownOffStep?.message ?? settledMessage;
  }

  function perform(action: PackingPuzzleTutorialAction): void {
    const current = latestProgressRef.current;
    if (current.phase !== "playing") {
      return;
    }
    setFinishedStep(null);
    const { puzzleState } = current.boardState;
    const { step: currentStep } = getTutorialSituation(
      packingPuzzleTutorial,
      current,
    );
    const next = performTutorialAction(packingPuzzleTutorial, current, action);
    const detail = describePackingPuzzleOperation(
      packingPuzzleTutorialBoard,
      puzzleState,
      action,
    );
    if (next === current && currentStep !== null) {
      offStepIdRef.current += 1;
      setOffStep({
        id: offStepIdRef.current,
        progress: current,
        message: describePackingPuzzleTutorialOffStep(
          currentStep,
          puzzleState,
          action,
        ),
      });
      return;
    }
    // 正方形のピースは押しても盤面が変わらないが、手を離した後は本番と同じく回る動きを返す。
    if (detail !== null) {
      operationIdRef.current += 1;
      setOperation({ ...detail, id: operationIdRef.current });
    }
    if (next === current) {
      return;
    }
    if (next.stepIndex !== current.stepIndex) {
      setFinishedStep({ progress: next, previous: current });
    }
    latestProgressRef.current = next;
    setProgress(next);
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
    setOffStep(null);
    setFinishedStep(null);
    setHintedProgress(null);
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
              markedCells={showsGoal ? undefined : guide?.cells}
              renderCellMark={() => (
                <TutorialCue kind="mark" recallId={recallId} ground="light" />
              )}
              renderOverlay={(layout) =>
                showsGoal || guide === null ? null : (
                  <>
                    {spotlitCells !== null && (
                      <CellSpotlight layout={layout} cells={spotlitCells} />
                    )}
                    {!holding && guide.pieceIndex !== null && (
                      <PieceCue
                        layout={layout}
                        puzzleState={progress.boardState.puzzleState}
                        pieceIndex={guide.pieceIndex}
                        gesture={guide.gesture}
                        outlined={guide.cells.length === 0}
                        recallId={recallId}
                      />
                    )}
                  </>
                )
              }
              onHoldingChange={handleHoldingChange}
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

  return (
    <TutorialOverlay
      presentation="stage"
      open={open}
      title={PACKING_PUZZLE_DISPLAY_NAME}
      pictogramSvg={pictogramSvg}
      background={<PackingPuzzleGround />}
      groundDesign={packingPuzzleGroundDesign}
      intro={packingPuzzleTutorial.intro}
      recap={packingPuzzleTutorial.rules.map((rule) => rule.label)}
      message={getMessage()}
      phase={progress.phase}
      spotlighting={spotlitCells !== null}
      progress={getPackingPuzzleTutorialProgressRatio(progress.boardState)}
      progressStepCount={PACKING_PUZZLE_TUTORIAL_PROGRESS_STEP_COUNT}
      finish={finish}
      renderBoard={renderBoard}
      onIntroEnd={() => setProgress(finishTutorialIntro)}
      onRestart={handleRestart}
      onRequestHint={
        hintRequestable && guide === null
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

export const _private = { FINISHED_STEP_HOLD_MS };

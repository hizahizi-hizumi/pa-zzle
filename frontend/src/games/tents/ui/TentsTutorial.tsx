import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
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
import type { GameProgress } from "@/games/play";
import pictogramSvg from "@/games/tents/assets/pictogram.svg?raw";
import { TENTS_DISPLAY_NAME } from "@/games/tents/display-name";
import {
  createTentsOperation,
  type TentsOperation,
} from "@/games/tents/play/use-tents-play";
import type { TentsPlacements } from "@/games/tents/puzzle/board";
import { createTentsBoardView } from "@/games/tents/session/session";
import {
  type TentsTutorialAction,
  type TentsTutorialRuleId,
  tentsTutorial,
  tentsTutorialBoard,
} from "@/games/tents/tutorial/tutorial";
import { getTentsClearStepCount } from "@/games/tents/ui/board/clear/clear-steps";
import { TentsClearAnimation } from "@/games/tents/ui/board/clear/TentsClearAnimation";
import { STATE_MARK_DELAY_MS } from "@/games/tents/ui/board/state-mark-timing";
import { TentsBoard } from "@/games/tents/ui/board/TentsBoard";
import { TentsGround } from "@/games/tents/ui/TentsGround";
import { TentsHowToPlayDialog } from "@/games/tents/ui/TentsHowToPlayDialog";
import { useTentsSoundEffects } from "@/games/tents/ui/use-tents-sound-effects";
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

type TentsTutorialProgress = TutorialProgress<
  TentsTutorialRuleId,
  TentsPlacements
>;

type TentsTutorialProps = {
  open: boolean;
  playStart?: TutorialPlayStart;
  initialProgress?: TentsTutorialProgress;
  onClose: () => void;
};

const goalBoardView = createTentsBoardView(
  tentsTutorialBoard,
  tentsTutorial.goal(),
);
const soundProgressByPhase = {
  intro: "playing",
  playing: "playing",
  solved: "clearing",
  completed: "result",
} as const satisfies Record<TutorialPhase, GameProgress>;

const clearStepCount = getTentsClearStepCount(
  tentsTutorialBoard.squares.filter((square) => square === "tree").length,
);
const recap = tentsTutorial.rules.map(({ label }) => label);
/** 手を引く手順と、手を離してから解き終えるまでの1段。 */
const progressStepCount = tentsTutorial.steps.length + 1;

export function TentsTutorial({
  open,
  playStart,
  initialProgress,
  onClose,
}: TentsTutorialProps) {
  const [progress, setProgress] = useState<TentsTutorialProgress>(
    () => initialProgress ?? startTutorial(tentsTutorial),
  );
  const [recall, setRecall] = useState<{
    progress: TentsTutorialProgress;
    id: number;
  } | null>(null);
  const [settledViolationProgress, setSettledViolationProgress] =
    useState<TentsTutorialProgress | null>(null);
  const [operation, setOperation] = useState<TentsOperation | null>(null);
  // 開き直しても同じ知らせとみなされないよう、もう一度始めても数え直さない。
  const operationIdRef = useRef(0);
  const sweepBaseRef = useRef<TentsTutorialProgress | null>(null);
  const { step } = getTutorialSituation(tentsTutorial, progress);
  const { boardState, phase, violated } = progress;
  useTentsSoundEffects(operation, soundProgressByPhase[phase], clearStepCount);
  const playing = phase === "playing";
  const finished = phase === "solved" || phase === "completed";
  const boardView = useMemo(
    () => createTentsBoardView(tentsTutorialBoard, boardState),
    [boardState],
  );

  // 草にする途中で通るテントの違反では、一言を替えない。
  useEffect(() => {
    if (!open || !violated) {
      return;
    }
    const timer = window.setTimeout(
      () => setSettledViolationProgress(progress),
      STATE_MARK_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [open, violated, progress]);

  const handleClearAnimationComplete = useCallback(() => {
    setProgress(completeTutorial);
  }, []);

  function recallCue(): void {
    setRecall((current) => ({
      progress,
      id: current?.progress === progress ? current.id + 1 : 0,
    }));
  }

  function applyProgress(next: TentsTutorialProgress): void {
    const changed = next.boardState.some(
      (placement, cellIndex) => placement !== boardState[cellIndex],
    );
    if (changed) {
      operationIdRef.current += 1;
      setOperation(
        createTentsOperation(
          operationIdRef.current,
          boardState,
          next.boardState,
        ),
      );
    }
    setProgress(next);
  }

  function perform(action: TentsTutorialAction): void {
    const next = performTutorialAction(tentsTutorial, progress, action);
    if (next === progress && playing && step !== null) {
      recallCue();
      return;
    }
    applyProgress(next);
  }

  // 指を戻すと草も戻るよう、なぞっている間はいつもなぞり始める前の盤面から生やし直す。
  function sweepGrass(cellIndices: readonly number[]): void {
    const base = sweepBaseRef.current ?? progress;
    if (sweepBaseRef.current === null) {
      sweepBaseRef.current = base;
      if (step !== null) {
        recallCue();
      }
    }
    applyProgress(
      performTutorialAction(tentsTutorial, base, {
        type: "sweep",
        cellIndices,
      }),
    );
  }

  function endSweep(): void {
    sweepBaseRef.current = null;
  }

  function cancelSweep(): void {
    if (sweepBaseRef.current) {
      setProgress(sweepBaseRef.current);
      setOperation(null);
    }
    endSweep();
  }

  function restart(): void {
    sweepBaseRef.current = null;
    setOperation(null);
    setRecall(null);
    setSettledViolationProgress(null);
    setProgress(startTutorial(tentsTutorial));
  }

  // ゴールはもう見せたので、入口を通さずに最初の手順から始める。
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

  const cellOverlays: ReadonlyMap<number, ReactNode> =
    playing && step !== null
      ? new Map([
          [
            step.targetCellIndex,
            <span
              key="cue"
              aria-hidden="true"
              data-cell-cue="hint"
              className="pointer-events-none absolute inset-1"
            >
              <TutorialCue
                kind="pointer"
                placement="center"
                recallId={recall?.progress === progress ? recall.id : null}
                ground="light"
              />
            </span>,
          ],
        ])
      : new Map();

  function renderBoard({
    scene,
    playing: introPlaying,
    onSceneEnd,
  }: TutorialStageBoardIntro) {
    return (
      <div className="aspect-square w-[min(100cqw,100cqh,28rem)]">
        <TentsClearAnimation
          active={phase === "solved"}
          stepCount={clearStepCount}
          onComplete={handleClearAnimationComplete}
        >
          <TutorialCrossFadeIntroScene
            scene={scene}
            playing={introPlaying}
            onSceneEnd={onSceneEnd}
          >
            {(showsGoal) => (
              <TentsBoard
                board={showsGoal ? goalBoardView : boardView}
                operation={showsGoal ? null : operation}
                completed={showsGoal || finished}
                interactionDisabled={!playing}
                cellOverlays={showsGoal ? undefined : cellOverlays}
                onCycleCell={(cellIndex, direction) =>
                  perform({ type: "cycle", cellIndex, direction })
                }
                onPlaceCell={(cellIndex, placement) =>
                  perform({ type: "place", cellIndex, placement })
                }
                onSweepGrass={sweepGrass}
                onSweepEnd={endSweep}
                onSweepCancel={cancelSweep}
              />
            )}
          </TutorialCrossFadeIntroScene>
        </TentsClearAnimation>
      </div>
    );
  }

  return (
    <TutorialOverlay
      presentation="stage"
      open={open}
      title={TENTS_DISPLAY_NAME}
      pictogramSvg={pictogramSvg}
      background={<TentsGround />}
      intro={tentsTutorial.intro}
      recap={recap}
      message={getTutorialMessage(tentsTutorial, progress, {
        entry: finish.entry,
        violationSettled: settledViolationProgress === progress,
      })}
      phase={phase}
      progress={finished ? 1 : progress.stepIndex / progressStepCount}
      progressStepCount={progressStepCount}
      finish={finish}
      renderBoard={renderBoard}
      onIntroEnd={() => setProgress(finishTutorialIntro)}
      onRestart={handleRestart}
      renderHowToPlayDialog={(control) => <TentsHowToPlayDialog {...control} />}
      onClose={handleClose}
    />
  );
}

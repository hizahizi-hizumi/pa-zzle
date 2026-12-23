import {
  type CSSProperties,
  type ReactNode,
  useCallback,
  useEffect,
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
import pictogramSvg from "@/games/loop-puzzle/assets/pictogram.svg?raw";
import { LOOP_PUZZLE_DISPLAY_NAME } from "@/games/loop-puzzle/display-name";
import { countLoopPuzzleLines } from "@/games/loop-puzzle/puzzle/edge-state";
import {
  findLoopPuzzleTutorialHint,
  getLoopPuzzleTutorialBoardStatus,
  getLoopPuzzleTutorialProgressRatio,
  LOOP_PUZZLE_TUTORIAL_PROGRESS_STEP_COUNT,
  type LoopPuzzleTutorialAction,
  type LoopPuzzleTutorialBoardState,
  type LoopPuzzleTutorialRuleId,
  listLoopPuzzleTutorialCueEdges,
  loopPuzzleTutorial,
  loopPuzzleTutorialBoard,
} from "@/games/loop-puzzle/tutorial/tutorial";
import { getBoardAspectRatio } from "@/games/loop-puzzle/ui/board/board-geometry";
import { LoopPuzzleBoard } from "@/games/loop-puzzle/ui/board/LoopPuzzleBoard";
import { STATE_MARK_DELAY_MS } from "@/games/loop-puzzle/ui/board/state-mark-timing";
import { LoopPuzzleGround } from "@/games/loop-puzzle/ui/LoopPuzzleGround";
import { LoopPuzzleHowToPlayDialog } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog";
import { useLoopPuzzleSoundEffects } from "@/games/loop-puzzle/ui/use-loop-puzzle-sound-effects";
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

const soundProgressByPhase = {
  intro: "playing",
  playing: "playing",
  solved: "clearing",
  completed: "result",
} as const satisfies Record<TutorialPhase, GameProgress>;

type LoopPuzzleTutorialProgress = TutorialProgress<
  LoopPuzzleTutorialRuleId,
  LoopPuzzleTutorialBoardState
>;

type LoopPuzzleTutorialProps = {
  open: boolean;
  playStart?: TutorialPlayStart;
  /** テストで途中の盤面から始めるために渡す。 */
  initialProgress?: LoopPuzzleTutorialProgress;
  onClose: () => void;
};

export function LoopPuzzleTutorial({
  open,
  playStart,
  initialProgress,
  onClose,
}: LoopPuzzleTutorialProps) {
  const [progress, setProgress] = useState<LoopPuzzleTutorialProgress>(
    () => initialProgress ?? startTutorial(loopPuzzleTutorial),
  );
  // × へ進む途中で通る線が、数字より多くなったり枝分かれしたりしても、一言を替えない。
  const [settledProgress, setSettledProgress] =
    useState<LoopPuzzleTutorialProgress | null>(null);
  const [hintRequestedProgress, setHintRequestedProgress] =
    useState<LoopPuzzleTutorialProgress | null>(null);

  const { boardState, phase, violated } = progress;
  useLoopPuzzleSoundEffects(
    boardState.operations,
    soundProgressByPhase[phase],
    countLoopPuzzleLines(boardState.session.puzzleState),
  );
  const situation = getTutorialSituation(loopPuzzleTutorial, progress);
  const playing = phase === "playing";
  const celebrating = phase === "solved" || phase === "completed";
  const hintRequestable = playing && situation.step === null;
  const hint =
    hintRequestable && hintRequestedProgress === progress
      ? findLoopPuzzleTutorialHint(boardState)
      : null;
  const cueEdges =
    hint === null
      ? listLoopPuzzleTutorialCueEdges(situation, boardState)
      : [hint.edge];

  useEffect(() => {
    if (!open || !violated) {
      return;
    }
    const timer = window.setTimeout(
      () => setSettledProgress(progress),
      STATE_MARK_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [open, progress, violated]);

  const handleClearAnimationComplete = useCallback(() => {
    setProgress(completeTutorial);
  }, []);

  // 1回の指の動きで続けて届く操作を順に当てるので、描いたときの進み具合ではなく今の値から進める。
  function perform(action: LoopPuzzleTutorialAction): void {
    setProgress((current) =>
      performTutorialAction(loopPuzzleTutorial, current, action),
    );
  }

  function restart(): void {
    setSettledProgress(null);
    setHintRequestedProgress(null);
    setProgress(startTutorial(loopPuzzleTutorial));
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

  const finish: TutorialFinish = playStart
    ? {
        entry: "home",
        difficulty: playStart.difficulty,
        onStartPlay: handleStartPlay,
      }
    : { entry: "play", onReturnToPlay: handleClose };

  function renderCues(): Map<number, ReactNode> {
    return new Map(
      cueEdges.map((edge) => [
        edge,
        <TutorialCue
          key={edge}
          kind="pointer"
          placement="center"
          recallId={null}
          ground="dark"
        />,
      ]),
    );
  }

  function renderBoard({
    scene,
    playing: introPlaying,
    onSceneEnd,
  }: TutorialStageBoardIntro) {
    const style = {
      "--board-aspect-ratio": getBoardAspectRatio(loopPuzzleTutorialBoard),
    } as CSSProperties;
    return (
      <div
        className="aspect-(--board-aspect-ratio) w-[min(100cqw,100cqh*var(--board-aspect-ratio),24rem)]"
        style={style}
      >
        <TutorialCrossFadeIntroScene
          scene={scene}
          playing={introPlaying}
          onSceneEnd={onSceneEnd}
        >
          {function renderScene(showsGoal) {
            const shown = showsGoal ? loopPuzzleTutorial.goal() : boardState;
            return (
              <LoopPuzzleBoard
                board={loopPuzzleTutorialBoard}
                edgeStates={shown.session.puzzleState}
                status={getLoopPuzzleTutorialBoardStatus(situation, shown)}
                solved={showsGoal || celebrating}
                clearing={!showsGoal && phase === "solved"}
                interactionDisabled={!playing}
                edgeOverlays={
                  playing && scene === null ? renderCues() : undefined
                }
                onCycleEdge={(edge, direction) =>
                  perform({ type: "cycle", edge, direction })
                }
                onBeginStroke={(dot) => perform({ type: "begin-stroke", dot })}
                onMoveStroke={(dot) => perform({ type: "move-stroke", dot })}
                onEndStroke={() => perform({ type: "end-stroke" })}
                onClearAnimationComplete={handleClearAnimationComplete}
              />
            );
          }}
        </TutorialCrossFadeIntroScene>
      </div>
    );
  }

  return (
    <TutorialOverlay
      presentation="stage"
      open={open}
      title={LOOP_PUZZLE_DISPLAY_NAME}
      pictogramSvg={pictogramSvg}
      background={<LoopPuzzleGround />}
      intro={loopPuzzleTutorial.intro}
      recap={loopPuzzleTutorial.rules.map(({ label }) => label)}
      message={
        hint?.message ??
        getTutorialMessage(loopPuzzleTutorial, progress, {
          entry: finish.entry,
          violationSettled: settledProgress === progress,
        })
      }
      phase={phase}
      progress={
        celebrating ? 1 : getLoopPuzzleTutorialProgressRatio(boardState)
      }
      progressStepCount={LOOP_PUZZLE_TUTORIAL_PROGRESS_STEP_COUNT}
      finish={finish}
      renderBoard={renderBoard}
      onIntroEnd={() => setProgress(finishTutorialIntro)}
      onRestart={handleRestart}
      renderHowToPlayDialog={(control) => (
        <LoopPuzzleHowToPlayDialog {...control} />
      )}
      onRequestHint={
        hintRequestable && hint === null
          ? () => setHintRequestedProgress(progress)
          : null
      }
      onClose={handleClose}
    />
  );
}

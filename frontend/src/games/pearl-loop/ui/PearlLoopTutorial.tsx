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
import pictogramSvg from "@/games/pearl-loop/assets/pictogram.svg?raw";
import { PEARL_LOOP_DISPLAY_NAME } from "@/games/pearl-loop/display-name";
import type { PearlLoopBoardOrigin } from "@/games/pearl-loop/play/use-pearl-loop-play";
import { listPearlLoopErasingEdges } from "@/games/pearl-loop/session/session";
import {
  findPearlLoopTutorialHint,
  getPearlLoopTutorialBoardStatus,
  getPearlLoopTutorialProgressRatio,
  listPearlLoopTutorialCues,
  PEARL_LOOP_TUTORIAL_PROGRESS_STEP_COUNT,
  type PearlLoopTutorialAction,
  type PearlLoopTutorialBoardState,
  type PearlLoopTutorialRuleId,
  pearlLoopTutorial,
  pearlLoopTutorialBoard,
} from "@/games/pearl-loop/tutorial/tutorial";
import { getBoardAspectRatio } from "@/games/pearl-loop/ui/board/board-geometry";
import { ClearSkipButton } from "@/games/pearl-loop/ui/board/ClearSkipButton";
import {
  PearlLoopBoard,
  type PearlLoopBoardStage,
} from "@/games/pearl-loop/ui/board/PearlLoopBoard";
import { PearlLoopGround } from "@/games/pearl-loop/ui/PearlLoopGround";
import { PearlLoopHowToPlayDialog } from "@/games/pearl-loop/ui/PearlLoopHowToPlayDialog";
import { usePearlLoopSoundEffects } from "@/games/pearl-loop/ui/use-pearl-loop-sound-effects";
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

type PearlLoopTutorialProgress = TutorialProgress<
  PearlLoopTutorialRuleId,
  PearlLoopTutorialBoardState
>;

type PearlLoopTutorialProps = {
  open: boolean;
  playStart?: TutorialPlayStart;
  /** テストで途中の盤面から始めるために渡す。 */
  initialProgress?: PearlLoopTutorialProgress;
  onClose: () => void;
};

/** 解き終えた盤面では、まだ示していないルールの真珠も合った姿で見せる。 */
const goalSituation = {
  earnedRuleIds: pearlLoopTutorial.rules.map(({ id }) => id),
};

const VIOLATION_MESSAGE_DELAY_MS = 500;

const stageByPhase = {
  intro: "playing",
  playing: "playing",
  solved: "clearing",
  completed: "necklace",
} as const satisfies Record<TutorialPhase, PearlLoopBoardStage>;

const gameProgressByPhase = {
  intro: "playing",
  playing: "playing",
  solved: "clearing",
  completed: "result",
} as const satisfies Record<TutorialPhase, GameProgress>;

const boardStyle = {
  "--board-aspect-ratio": getBoardAspectRatio(pearlLoopTutorialBoard),
} as CSSProperties;

export function PearlLoopTutorial({
  open,
  playStart,
  initialProgress,
  onClose,
}: PearlLoopTutorialProps) {
  const [progress, setProgress] = useState<PearlLoopTutorialProgress>(
    () => initialProgress ?? startTutorial(pearlLoopTutorial),
  );
  const [boardOrigin, setBoardOrigin] =
    useState<PearlLoopBoardOrigin>("returned");
  const [settledViolationProgress, setSettledViolationProgress] =
    useState<PearlLoopTutorialProgress | null>(null);
  const [hintRequestedProgress, setHintRequestedProgress] =
    useState<PearlLoopTutorialProgress | null>(null);

  const { boardState, phase, violated } = progress;
  const situation = getTutorialSituation(pearlLoopTutorial, progress);
  const playing = phase === "playing";
  const celebrating = phase === "solved" || phase === "completed";
  const stage = stageByPhase[phase];
  const hintRequestable = playing && situation.step === null;
  const hint =
    hintRequestable && hintRequestedProgress === progress
      ? findPearlLoopTutorialHint(boardState)
      : null;
  const cues =
    hint === null
      ? listPearlLoopTutorialCues(situation, boardState)
      : [hint.cue];

  usePearlLoopSoundEffects(
    pearlLoopTutorialBoard,
    boardState.session.puzzleState,
    boardOrigin,
    gameProgressByPhase[phase],
  );

  useEffect(() => {
    if (!open || !violated) {
      return;
    }
    // なぞりが行き過ぎて戻る間の一瞬の違反で、一言がちらつかないようにする。
    const timer = window.setTimeout(
      () => setSettledViolationProgress(progress),
      VIOLATION_MESSAGE_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [open, progress, violated]);

  const handleClearAnimationComplete = useCallback(() => {
    setProgress(completeTutorial);
  }, []);

  // 1回の指の動きで続けて届く操作を順に当てるので、描いたときの進み具合ではなく今の値から進める。
  function perform(action: PearlLoopTutorialAction): void {
    setBoardOrigin(action.type === "cancel-stroke" ? "returned" : "operated");
    setProgress((current) =>
      performTutorialAction(pearlLoopTutorial, current, action),
    );
  }

  function restart(): void {
    setBoardOrigin("returned");
    setSettledViolationProgress(null);
    setHintRequestedProgress(null);
    setProgress(startTutorial(pearlLoopTutorial));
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
      cues.map((cue) => [
        cue.edge,
        cue.kind === "mark" ? (
          <TutorialCue
            key={cue.edge}
            kind="mark"
            recallId={null}
            ground="light"
          />
        ) : (
          <TutorialCue
            key={cue.edge}
            kind="pointer"
            placement="center"
            swipe={cue.kind === "trace" ? cue.direction : undefined}
            recallId={null}
            ground="light"
          />
        ),
      ]),
    );
  }

  function renderBoard({
    scene,
    playing: introPlaying,
    onSceneEnd,
  }: TutorialStageBoardIntro) {
    return (
      <div
        className="relative aspect-(--board-aspect-ratio) w-[min(100cqw,100cqh*var(--board-aspect-ratio),24rem)]"
        style={boardStyle}
      >
        <TutorialCrossFadeIntroScene
          scene={scene}
          playing={introPlaying}
          onSceneEnd={onSceneEnd}
        >
          {function renderScene(showsGoal) {
            const shown = showsGoal ? pearlLoopTutorial.goal() : boardState;
            return (
              <PearlLoopBoard
                board={pearlLoopTutorialBoard}
                edgeStates={shown.session.puzzleState}
                status={getPearlLoopTutorialBoardStatus(
                  showsGoal ? goalSituation : situation,
                  shown,
                )}
                stage={showsGoal ? "finished-loop" : stage}
                erasingEdges={listPearlLoopErasingEdges(shown.session)}
                interactionDisabled={!playing}
                edgeOverlays={
                  playing && scene === null ? renderCues() : undefined
                }
                onTapEdge={(edge) => perform({ type: "tap", edge })}
                onCycleEdge={(edge) => perform({ type: "cycle", edge })}
                onBeginStroke={(cell) =>
                  perform({ type: "begin-stroke", cell })
                }
                onMoveStroke={(cell) => perform({ type: "move-stroke", cell })}
                onEndStroke={() => perform({ type: "end-stroke" })}
                onCancelStroke={() => perform({ type: "cancel-stroke" })}
                onClearAnimationComplete={handleClearAnimationComplete}
              />
            );
          }}
        </TutorialCrossFadeIntroScene>
        {stage === "clearing" && (
          <ClearSkipButton onSkip={handleClearAnimationComplete} />
        )}
      </div>
    );
  }

  return (
    <TutorialOverlay
      presentation="stage"
      open={open}
      title={PEARL_LOOP_DISPLAY_NAME}
      pictogramSvg={pictogramSvg}
      background={<PearlLoopGround />}
      intro={pearlLoopTutorial.intro}
      recap={pearlLoopTutorial.rules.map(({ label }) => label)}
      message={
        hint?.message ??
        getTutorialMessage(pearlLoopTutorial, progress, {
          entry: finish.entry,
          violationSettled: settledViolationProgress === progress,
        })
      }
      phase={phase}
      progress={celebrating ? 1 : getPearlLoopTutorialProgressRatio(boardState)}
      progressStepCount={PEARL_LOOP_TUTORIAL_PROGRESS_STEP_COUNT}
      finish={finish}
      renderBoard={renderBoard}
      onIntroEnd={() => setProgress(finishTutorialIntro)}
      onRestart={handleRestart}
      renderHowToPlayDialog={(control) => (
        <PearlLoopHowToPlayDialog {...control} />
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

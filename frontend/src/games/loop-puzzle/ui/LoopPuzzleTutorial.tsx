import {
  type ComponentProps,
  type CSSProperties,
  type ReactNode,
  useCallback,
  useEffect,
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
import pictogramSvg from "@/games/loop-puzzle/assets/pictogram.svg?raw";
import { LOOP_PUZZLE_DISPLAY_NAME } from "@/games/loop-puzzle/display-name";
import {
  countLoopPuzzleLines,
  type LoopPuzzleEdgeStates,
} from "@/games/loop-puzzle/puzzle/edge-state";
import { getLoopPuzzleEdgeDots } from "@/games/loop-puzzle/puzzle/grid";
import {
  describeLoopPuzzleTutorialStep,
  findLoopPuzzleTutorialHint,
  findLoopPuzzleTutorialViolationFixEdge,
  getLoopPuzzleTutorialBoardStatus,
  getLoopPuzzleTutorialProgressRatio,
  LOOP_PUZZLE_TUTORIAL_PROGRESS_STEP_COUNT,
  type LoopPuzzleTutorialAction,
  type LoopPuzzleTutorialBoardState,
  type LoopPuzzleTutorialRuleId,
  type LoopPuzzleTutorialStep,
  listLoopPuzzleTutorialRemainingTargets,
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
  type TutorialMessage,
  type TutorialPhase,
  type TutorialProgress,
} from "@/games/tutorial";

/** 手順を終えた手の結果を読み取れるよう、次の一言と印へ替えるまで置く間。 */
const NEXT_STEP_DELAY_MS = 900;

const IDLE_POINTER_DELAY_MS = 6000;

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

type DistributiveOmit<T, Key extends PropertyKey> = T extends unknown
  ? Omit<T, Key>
  : never;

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
  // 1回の指の動きで続けて届く操作を、描き直しを待たずに順に当てるため、今の進み具合を同時に持つ。
  const progressRef = useRef(progress);
  // × へ進む途中で通る線が、数字より多くなったり枝分かれしたりしても、一言を替えない。
  const [settledEdgeStates, setSettledEdgeStates] =
    useState<LoopPuzzleEdgeStates | null>(null);
  const [hintedEdgeStates, setHintedEdgeStates] =
    useState<LoopPuzzleEdgeStates | null>(null);
  const [idleEdgeStates, setIdleEdgeStates] =
    useState<LoopPuzzleEdgeStates | null>(null);
  const [recallId, setRecallId] = useState<number | null>(null);
  const [lingeringStep, setLingeringStep] =
    useState<LoopPuzzleTutorialStep | null>(null);

  const { boardState, phase, violated } = progress;
  const { puzzleState } = boardState.session;
  useLoopPuzzleSoundEffects(
    boardState.operations,
    soundProgressByPhase[phase],
    countLoopPuzzleLines(puzzleState),
  );
  const situation = getTutorialSituation(loopPuzzleTutorial, progress);
  const playing = phase === "playing";
  const celebrating = phase === "solved" || phase === "completed";
  const violationSettled = violated && settledEdgeStates === puzzleState;
  const step = lingeringStep === null && playing ? situation.step : null;
  const hintRequestable =
    playing &&
    situation.step === null &&
    lingeringStep === null &&
    !violationSettled;
  const hint =
    hintRequestable && hintedEdgeStates === puzzleState
      ? findLoopPuzzleTutorialHint(boardState)
      : null;
  const fixEdge = violationSettled
    ? findLoopPuzzleTutorialViolationFixEdge(situation, boardState)
    : null;
  const choosing = step?.kind === "choose" && !violated;

  useEffect(() => {
    if (!open || !violated) {
      return;
    }
    const timer = window.setTimeout(
      () => setSettledEdgeStates(puzzleState),
      STATE_MARK_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [open, puzzleState, violated]);

  useEffect(() => {
    if (!open || lingeringStep === null) {
      return;
    }
    const timer = window.setTimeout(
      () => setLingeringStep(null),
      NEXT_STEP_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [open, lingeringStep]);

  useEffect(() => {
    if (!open || !choosing) {
      return;
    }
    const timer = window.setTimeout(
      () => setIdleEdgeStates(puzzleState),
      IDLE_POINTER_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [open, puzzleState, choosing]);

  function updateProgress(
    update: (current: LoopPuzzleTutorialProgress) => LoopPuzzleTutorialProgress,
  ): void {
    progressRef.current = update(progressRef.current);
    setProgress(progressRef.current);
  }

  const handleClearAnimationComplete = useCallback(() => {
    progressRef.current = completeTutorial(progressRef.current);
    setProgress(progressRef.current);
  }, []);

  function perform(action: LoopPuzzleTutorialAction): void {
    const before = progressRef.current;
    const { step: performedStep } = getTutorialSituation(
      loopPuzzleTutorial,
      before,
    );
    const next = performTutorialAction(loopPuzzleTutorial, before, action);
    const edgeStatesChanged =
      next.boardState.session.puzzleState !==
      before.boardState.session.puzzleState;
    if (next.stepIndex !== before.stepIndex) {
      setLingeringStep(performedStep);
    }
    if (edgeStatesChanged) {
      setRecallId(null);
    } else if (next === before || next.boardState.offStep) {
      setRecallId((id) => (id ?? 0) + 1);
    }
    progressRef.current = next;
    setProgress(next);
  }

  function restart(): void {
    setSettledEdgeStates(null);
    setHintedEdgeStates(null);
    setIdleEdgeStates(null);
    setRecallId(null);
    setLingeringStep(null);
    updateProgress(() => startTutorial(loopPuzzleTutorial));
  }

  function handleRestart(): void {
    restart();
    updateProgress(finishTutorialIntro);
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

  /** 印を、隣の辺の印と離れる大きさの丸にする。 */
  function renderCue(
    cue: DistributiveOmit<ComponentProps<typeof TutorialCue>, "ground">,
  ): ReactNode {
    return (
      <span key={cue.kind} className="absolute inset-[4%] rounded-full">
        <TutorialCue {...cue} ground="dark" />
      </span>
    );
  }

  function renderEdgeCues(): Map<number, ReactNode> {
    const cues = new Map<number, ReactNode>();
    for (const edge of (lingeringStep ?? step)?.targets ?? []) {
      if (puzzleState[edge] === "line") {
        cues.set(edge, renderCue({ kind: "acknowledgement", id: edge }));
      }
    }
    if (fixEdge !== null) {
      // 指を添えると、線の横の赤い数字を隠す。
      return cues.set(fixEdge, renderCue({ kind: "mark", recallId }));
    }
    const pointer = {
      kind: "pointer",
      placement: "center",
      recallId,
    } as const;
    if (hint !== null) {
      return cues.set(hint.edge, renderCue(pointer));
    }
    if (step?.kind !== "choose") {
      return cues;
    }
    for (const edge of step.candidateEdges) {
      if (puzzleState[edge] === null) {
        cues.set(edge, renderCue({ kind: "mark", recallId }));
      }
    }
    const [nextTarget] = listLoopPuzzleTutorialRemainingTargets(
      step,
      boardState,
    );
    if (
      choosing &&
      idleEdgeStates === puzzleState &&
      nextTarget !== undefined
    ) {
      cues.set(nextTarget, renderCue(pointer));
    }
    return cues;
  }

  /** なぞる手順の、指を置く点と、着く点。 */
  function renderDotCues(): Map<number, ReactNode> {
    const cues = new Map<number, ReactNode>();
    if (step?.kind !== "trace") {
      return cues;
    }
    const dots = listLoopPuzzleTutorialRemainingTargets(
      step,
      boardState,
    ).flatMap((edge) => [
      ...getLoopPuzzleEdgeDots(loopPuzzleTutorialBoard, edge),
    ]);
    const [from] = dots;
    const to = dots.at(-1);
    if (from !== undefined && to !== undefined) {
      cues.set(
        from,
        renderCue({
          kind: "pointer",
          swipe: "down",
          outlined: false,
          recallId,
        }),
      );
      cues.set(to, renderCue({ kind: "mark", recallId }));
    }
    return cues;
  }

  function getMessage(): TutorialMessage {
    if (hint !== null) {
      return hint.message;
    }
    if (fixEdge === null && lingeringStep !== null) {
      return lingeringStep.message;
    }
    return step !== null && !violationSettled
      ? describeLoopPuzzleTutorialStep(step, boardState)
      : getTutorialMessage(loopPuzzleTutorial, progress, {
          entry: finish.entry,
          violationSettled,
        });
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
                  playing && scene === null ? renderEdgeCues() : undefined
                }
                dotOverlays={
                  playing && scene === null ? renderDotCues() : undefined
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
      message={getMessage()}
      phase={phase}
      progress={
        celebrating ? 1 : getLoopPuzzleTutorialProgressRatio(boardState)
      }
      progressStepCount={LOOP_PUZZLE_TUTORIAL_PROGRESS_STEP_COUNT}
      finish={finish}
      renderBoard={renderBoard}
      onIntroEnd={() => updateProgress(finishTutorialIntro)}
      onRestart={handleRestart}
      renderHowToPlayDialog={(control) => (
        <LoopPuzzleHowToPlayDialog {...control} />
      )}
      onRequestHint={
        hintRequestable && hint === null
          ? () => setHintedEdgeStates(puzzleState)
          : null
      }
      onClose={handleClose}
    />
  );
}

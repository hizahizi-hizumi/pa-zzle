import {
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import {
  type TutorialFinish,
  TutorialOverlay,
  type TutorialPlayStart,
  type TutorialStageBoardIntro,
} from "@/components/TutorialOverlay";
import { findArrowKeyDirection } from "@/games/arrow-key-direction";
import { HITOFUDE_PUZZLE_DISPLAY_NAME } from "@/games/hitofude-puzzle/display-name";
import type {
  HitofudePuzzleBlockedMove,
  HitofudePuzzlePathNotice,
} from "@/games/hitofude-puzzle/play/use-hitofude-puzzle-play";
import type { HitofudePuzzleTraceStep } from "@/games/hitofude-puzzle/puzzle/transitions";
import {
  describeHitofudePuzzleTutorialHint,
  findHitofudePuzzleTutorialHint,
  findHitofudePuzzleTutorialViolation,
  getHitofudePuzzleTutorialProgressRatio,
  getHitofudePuzzleTutorialStepMarks,
  getHitofudePuzzleTutorialStepReasonCells,
  HITOFUDE_PUZZLE_TUTORIAL_PROGRESS_STEP_COUNT,
  HITOFUDE_PUZZLE_TUTORIAL_RECAP,
  type HitofudePuzzleTutorialAction,
  type HitofudePuzzleTutorialBoardState,
  type HitofudePuzzleTutorialMove,
  type HitofudePuzzleTutorialRuleId,
  type HitofudePuzzleTutorialStep,
  hitofudePuzzleTutorial,
  hitofudePuzzleTutorialBoard,
  isHitofudePuzzleTutorialDeadEnd,
} from "@/games/hitofude-puzzle/tutorial/tutorial";
import type { HitofudePuzzleCellCue } from "@/games/hitofude-puzzle/ui/board/cell-cue";
import { HitofudePuzzleBoard } from "@/games/hitofude-puzzle/ui/board/HitofudePuzzleBoard";
import { HitofudePuzzleGround } from "@/games/hitofude-puzzle/ui/HitofudePuzzleGround";
import { HitofudePuzzleHowToPlayDialog } from "@/games/hitofude-puzzle/ui/HitofudePuzzleHowToPlayDialog";
import { HitofudePuzzleTutorialRewind } from "@/games/hitofude-puzzle/ui/HitofudePuzzleTutorial/HitofudePuzzleTutorialRewind";
import { hitofudePuzzleGroundDesign } from "@/games/hitofude-puzzle/ui/hitofude-puzzle-ground-design";
import { hitofudePuzzlePictogram } from "@/games/hitofude-puzzle/ui/hitofude-puzzle-pictogram";
import { useHitofudePuzzleSoundEffects } from "@/games/hitofude-puzzle/ui/use-hitofude-puzzle-sound-effects";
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

type HitofudePuzzleTutorialProgress = TutorialProgress<
  HitofudePuzzleTutorialRuleId,
  HitofudePuzzleTutorialBoardState
>;

type HitofudePuzzleTutorialProps = {
  open: boolean;
  playStart?: TutorialPlayStart;
  initialProgress?: HitofudePuzzleTutorialProgress;
  onClose: () => void;
};

type HitofudePuzzleTutorialReaction = {
  id: number;
  move: HitofudePuzzleTutorialMove;
  head: number;
};

type HitofudePuzzleTutorialRecall = {
  id: number;
  progress: HitofudePuzzleTutorialProgress;
};

const NEXT_STEP_CUE_DELAY_MS = 700;

const VIOLATION_MESSAGE_DELAY_MS = 500;

const goalPath = hitofudePuzzleTutorial.goal().path;

const soundProgressByPhase = {
  intro: "playing",
  playing: "playing",
  solved: "clearing",
  completed: "result",
} as const satisfies Record<TutorialPhase, GameProgress>;

function getHead(state: HitofudePuzzleTutorialBoardState): number {
  return state.path.at(-1) ?? hitofudePuzzleTutorialBoard.start;
}

function toBlockedMove(
  reaction: HitofudePuzzleTutorialReaction | null,
): HitofudePuzzleBlockedMove | null {
  return reaction?.move.type === "blocked"
    ? {
        id: reaction.id,
        direction: reaction.move.direction,
        cell: reaction.move.cell,
      }
    : null;
}

function toPathNotice(
  reaction: HitofudePuzzleTutorialReaction | null,
): HitofudePuzzlePathNotice | null {
  if (reaction === null) {
    return null;
  }
  const { id, move, head } = reaction;
  switch (move.type) {
    case "extended":
      return { id, change: "extended", head };
    case "shortened":
      return { id, change: "shortened", head };
    case "blocked":
      return { id, change: "blocked", cell: move.cell, reason: move.reason };
  }
}

type HitofudePuzzleTutorialMarks = {
  cells: readonly number[];
  pointed: boolean;
};

const noMarks: HitofudePuzzleTutorialMarks = { cells: [], pointed: false };

function getCellCues(
  progress: HitofudePuzzleTutorialProgress,
  completedStep: HitofudePuzzleTutorialStep | null,
  marks: HitofudePuzzleTutorialMarks,
  recallId: number | null,
): HitofudePuzzleCellCue[] {
  const acknowledgements = (completedStep?.route ?? [])
    .filter((cell) => !marks.cells.includes(cell))
    .map(
      (cell): HitofudePuzzleCellCue => ({
        cell,
        kind: "extended",
        id: progress.boardState.moveCount,
      }),
    );
  return [
    ...acknowledgements,
    ...marks.cells.map(
      (cell): HitofudePuzzleCellCue => ({
        cell,
        kind: "mark",
        recallId,
        pointed: marks.pointed,
      }),
    ),
  ];
}

export function HitofudePuzzleTutorial({
  open,
  playStart,
  initialProgress,
  onClose,
}: HitofudePuzzleTutorialProps) {
  const [progress, setProgress] = useState<HitofudePuzzleTutorialProgress>(
    () => initialProgress ?? startTutorial(hitofudePuzzleTutorial),
  );
  // 1回のなぞりで指が何マスも移ると、続けて手を受ける。描き直しを待たずに次の手を今の進行へ当てるため、進行を同時に持つ。
  const progressRef = useRef(progress);
  const [reaction, setReaction] =
    useState<HitofudePuzzleTutorialReaction | null>(null);
  // 再開しても前の回と同じ反応の識別子にならないようにする。
  const reactionIdRef = useRef(0);
  const [cueShownProgress, setCueShownProgress] =
    useState<HitofudePuzzleTutorialProgress | null>(null);
  const [settledViolationProgress, setSettledViolationProgress] =
    useState<HitofudePuzzleTutorialProgress | null>(null);
  const [hintRequestedProgress, setHintRequestedProgress] =
    useState<HitofudePuzzleTutorialProgress | null>(null);
  const [recall, setRecall] = useState<HitofudePuzzleTutorialRecall | null>(
    null,
  );
  const [steppedProgress, setSteppedProgress] =
    useState<HitofudePuzzleTutorialProgress | null>(null);
  const strokeSpentRef = useRef(false);
  const boardAreaRef = useRef<HTMLDivElement>(null);
  const situation = getTutorialSituation(hitofudePuzzleTutorial, progress);
  const { step } = situation;
  const guiding = step !== null;
  const { boardState } = progress;
  const playing = progress.phase === "playing";
  const head = getHead(boardState);
  const recallId = recall?.progress === progress ? recall.id : null;
  const completedStep =
    steppedProgress === progress
      ? (hitofudePuzzleTutorial.steps[progress.stepIndex - 1] ?? null)
      : null;
  const lingering =
    playing && completedStep !== null && cueShownProgress !== progress;
  const violationSettled = settledViolationProgress === progress;
  const violation =
    playing && progress.violated && violationSettled
      ? findHitofudePuzzleTutorialViolation(situation, boardState)
      : null;
  const hintRequestable = playing && !guiding && !progress.violated;
  const hint =
    hintRequestable && hintRequestedProgress === progress
      ? findHitofudePuzzleTutorialHint(boardState)
      : null;
  const marks = getMarks();

  function getMarks(): HitofudePuzzleTutorialMarks {
    if (!playing || lingering) {
      return noMarks;
    }
    if (violation?.fixCell != null) {
      return { cells: [violation.fixCell], pointed: true };
    }
    if (guiding) {
      const cells = getHitofudePuzzleTutorialStepMarks(situation, boardState);
      return { cells, pointed: step.marks.length === 1 };
    }
    return hint === null ? noMarks : { cells: [hint.cell], pointed: true };
  }

  useHitofudePuzzleSoundEffects(
    toPathNotice(reaction),
    soundProgressByPhase[progress.phase],
    boardState.path.length,
  );

  useEffect(() => {
    if (!open || !lingering) {
      return;
    }
    const timer = window.setTimeout(
      () => setCueShownProgress(progress),
      NEXT_STEP_CUE_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [open, progress, lingering]);

  useEffect(() => {
    if (!open || !progress.violated) {
      return;
    }
    const timer = window.setTimeout(
      // なぞりの途中の一瞬の違反で、一言と印がちらつかないようにする。
      () => setSettledViolationProgress(progress),
      VIOLATION_MESSAGE_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [open, progress]);

  function changeProgress(next: HitofudePuzzleTutorialProgress): void {
    progressRef.current = next;
    setProgress(next);
  }

  const handleClearAnimationComplete = useCallback(() => {
    const completed = completeTutorial(progressRef.current);
    progressRef.current = completed;
    setProgress(completed);
  }, []);

  function handleIntroEnd(): void {
    changeProgress(finishTutorialIntro(progressRef.current));
  }

  function recallMark(current: HitofudePuzzleTutorialProgress): void {
    setRecall((previous) => ({
      id: previous?.progress === current ? previous.id + 1 : 0,
      progress: current,
    }));
  }

  function perform(action: HitofudePuzzleTutorialAction): void {
    const current = progressRef.current;
    if (current.phase !== "playing") {
      return;
    }
    const next = performTutorialAction(hitofudePuzzleTutorial, current, action);
    if (next === current) {
      if (getTutorialSituation(hitofudePuzzleTutorial, current).step !== null) {
        recallMark(current);
      }
      return;
    }
    if (next.stepIndex !== current.stepIndex) {
      strokeSpentRef.current = true;
      setSteppedProgress(next);
    }
    changeProgress(next);
    const { lastMove } = next.boardState;
    if (lastMove !== null) {
      reactionIdRef.current += 1;
      setReaction({
        id: reactionIdRef.current,
        move: lastMove,
        head: getHead(next.boardState),
      });
    }
  }

  function handleBeginStroke(cell: number): void {
    strokeSpentRef.current = false;
    const current = progressRef.current;
    if (cell === getHead(current.boardState)) {
      return;
    }
    perform({ type: "press", cell });
  }

  function handleTraceStroke(traceStep: HitofudePuzzleTraceStep): void {
    // 次の一言と印を見てから次のなぞりを始めさせる。
    if (!strokeSpentRef.current) {
      perform({ type: "trace", step: traceStep });
    }
  }

  function handleEndStroke(): void {
    strokeSpentRef.current = false;
  }

  const moveHeadByArrowKey = useEffectEvent((event: KeyboardEvent) => {
    const direction = findArrowKeyDirection(event.key);
    const dialog = boardAreaRef.current?.closest('[role="dialog"]');
    if (
      direction === null ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      !(event.target instanceof Node) ||
      !dialog?.contains(event.target)
    ) {
      return;
    }
    event.preventDefault();
    perform({ type: "move", direction });
  });

  // 閉じるボタンなどのどの部品よりも先に（捕捉の段階で）受ける。
  useEffect(() => {
    if (!open || progress.phase !== "playing") {
      return;
    }
    function handleKeyDown(event: KeyboardEvent): void {
      moveHeadByArrowKey(event);
    }
    window.addEventListener("keydown", handleKeyDown, { capture: true });
    return () =>
      window.removeEventListener("keydown", handleKeyDown, { capture: true });
  }, [open, progress.phase]);

  function restart(): void {
    strokeSpentRef.current = false;
    setCueShownProgress(null);
    setSettledViolationProgress(null);
    setHintRequestedProgress(null);
    setRecall(null);
    setSteppedProgress(null);
    setReaction(null);
    changeProgress(startTutorial(hitofudePuzzleTutorial));
  }

  function handleRestart(): void {
    restart();
    changeProgress(finishTutorialIntro(progressRef.current));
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

  function getSpotlitCells(): number[] | null {
    if (!playing) {
      return null;
    }
    const violationCells =
      violation === null
        ? []
        : [
            head,
            ...violation.cells,
            ...(violation.fixCell === null ? [] : [violation.fixCell]),
          ];
    const focused = getFocusedCells();
    if (focused.length === 0 && violationCells.length === 0) {
      return null;
    }
    return [...new Set([...focused, ...violationCells])];
  }

  function getFocusedCells(): number[] {
    if (lingering) {
      return completedStep.reasonCells.length === 0
        ? []
        : [...completedStep.route, ...completedStep.reasonCells];
    }
    if (guiding) {
      const reasonCells = getHitofudePuzzleTutorialStepReasonCells(situation);
      const routeCells = step.route.filter(
        (cell) => !boardState.path.includes(cell),
      );
      return reasonCells.length === 0
        ? []
        : [head, ...marks.cells, ...routeCells, ...reasonCells];
    }
    return hint?.kind === "extend" && hint.reasonCells.length > 0
      ? [head, hint.cell, ...hint.reasonCells]
      : [];
  }

  function getMessage(): TutorialMessage {
    if (lingering) {
      return completedStep.message;
    }
    if (recallId !== null && step !== null && violation === null) {
      return step.message;
    }
    const hintMessage =
      hint === null ? null : describeHitofudePuzzleTutorialHint(hint);
    return (
      hintMessage ??
      getTutorialMessage(hitofudePuzzleTutorial, progress, {
        entry: finish.entry,
        violationSettled,
      })
    );
  }

  function renderBoard({
    scene,
    playing: scenePlaying,
    onSceneEnd,
  }: TutorialStageBoardIntro) {
    const solved =
      progress.phase === "solved" || progress.phase === "completed";
    const onBoard = scene === null && playing;
    return (
      <div
        ref={boardAreaRef}
        className="relative aspect-square w-[min(100cqw,100cqh-0.75rem,28rem)]"
      >
        <HitofudePuzzleTutorialRewind
          path={goalPath}
          active={scene === "start" && scenePlaying}
          onComplete={onSceneEnd}
        >
          {(rewindingPath) => (
            <HitofudePuzzleBoard
              board={hitofudePuzzleTutorialBoard}
              path={
                rewindingPath ?? (scene === "goal" ? goalPath : boardState.path)
              }
              isDeadEnd={
                scene === null && isHitofudePuzzleTutorialDeadEnd(boardState)
              }
              blockedMove={scene === null ? toBlockedMove(reaction) : null}
              solved={rewindingPath === null && (scene === "goal" || solved)}
              clearing={
                (scene === "goal" && scenePlaying) ||
                progress.phase === "solved"
              }
              interactionDisabled={!playing}
              cues={
                onBoard
                  ? getCellCues(progress, completedStep, marks, recallId)
                  : []
              }
              spotlitCells={onBoard ? spotlitCells : null}
              onBeginStroke={handleBeginStroke}
              onTraceStroke={handleTraceStroke}
              onEndStroke={handleEndStroke}
              onClearAnimationComplete={
                scene === "goal" ? onSceneEnd : handleClearAnimationComplete
              }
            />
          )}
        </HitofudePuzzleTutorialRewind>
      </div>
    );
  }

  const spotlitCells = getSpotlitCells();

  return (
    <TutorialOverlay
      presentation="stage"
      open={open}
      title={HITOFUDE_PUZZLE_DISPLAY_NAME}
      pictogram={hitofudePuzzlePictogram}
      background={<HitofudePuzzleGround />}
      groundDesign={hitofudePuzzleGroundDesign}
      intro={hitofudePuzzleTutorial.intro}
      recap={HITOFUDE_PUZZLE_TUTORIAL_RECAP}
      message={getMessage()}
      phase={progress.phase}
      spotlighting={spotlitCells !== null}
      progress={
        progress.phase === "solved" || progress.phase === "completed"
          ? 1
          : getHitofudePuzzleTutorialProgressRatio(boardState)
      }
      progressStepCount={HITOFUDE_PUZZLE_TUTORIAL_PROGRESS_STEP_COUNT}
      finish={finish}
      renderBoard={renderBoard}
      onIntroEnd={handleIntroEnd}
      onRestart={handleRestart}
      renderHowToPlayDialog={(control) => (
        <HitofudePuzzleHowToPlayDialog {...control} />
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

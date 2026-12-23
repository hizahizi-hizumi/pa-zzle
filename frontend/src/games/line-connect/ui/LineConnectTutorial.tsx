import {
  type CSSProperties,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  type TutorialFinish,
  TutorialOverlay,
  type TutorialPlayStart,
  type TutorialStageBoardIntro,
} from "@/components/TutorialOverlay";
import type { BoardTraceStep } from "@/games/board-finger-trace";
import pictogramSvg from "@/games/line-connect/assets/pictogram.svg?raw";
import { LINE_CONNECT_DISPLAY_NAME } from "@/games/line-connect/display-name";
import type {
  LineConnectBoard as LineConnectBoardState,
  LineConnectDirection,
} from "@/games/line-connect/puzzle/board";
import type { LineConnectDrawing } from "@/games/line-connect/puzzle/drawing";
import {
  countLineConnectTutorialSolvedLines,
  findLineConnectTutorialHint,
  getLineConnectTutorialLeftoverMarks,
  getLineConnectTutorialReasonCells,
  getLineConnectTutorialStepMarks,
  getLineConnectTutorialStepRoute,
  LINE_CONNECT_TUTORIAL_RECAP,
  type LineConnectTutorialAction,
  type LineConnectTutorialBoardState,
  type LineConnectTutorialRuleId,
  lineConnectTutorial,
  lineConnectTutorialBoard,
} from "@/games/line-connect/tutorial/tutorial";
import type { LineConnectCellCue } from "@/games/line-connect/ui/board/cell-cue";
import { LineConnectBoard } from "@/games/line-connect/ui/board/LineConnectBoard";
import { LINE_CONNECT_CLOTH_MARGIN } from "@/games/line-connect/ui/board/LineConnectFigure/LineConnectCloth";
import { LineConnectGround } from "@/games/line-connect/ui/LineConnectGround";
import { LineConnectHowToPlayDialog } from "@/games/line-connect/ui/LineConnectHowToPlayDialog";
import { LineConnectTutorialRewind } from "@/games/line-connect/ui/LineConnectTutorial/LineConnectTutorialRewind";
import { useLineConnectArrowKeys } from "@/games/line-connect/ui/use-line-connect-arrow-keys";
import { useLineConnectSoundEffects } from "@/games/line-connect/ui/use-line-connect-sound-effects";
import type { GameProgress } from "@/games/play";
import {
  completeTutorial,
  finishTutorialIntro,
  getTutorialMessage,
  getTutorialSituation,
  performTutorialAction,
  startTutorial,
  type TutorialMessage,
  type TutorialProgress,
} from "@/games/tutorial";

type LineConnectTutorialProgress = TutorialProgress<
  LineConnectTutorialRuleId,
  LineConnectTutorialBoardState
>;

type LineConnectTutorialProps = {
  open: boolean;
  playStart?: TutorialPlayStart;
  initialProgress?: LineConnectTutorialProgress;
  onClose: () => void;
};

const soundProgressByPhase = {
  intro: "playing",
  playing: "playing",
  solved: "clearing",
  completed: "result",
} as const satisfies Record<LineConnectTutorialProgress["phase"], GameProgress>;

/** つないだ結果を読み取ってから、次の一言と印へ替える間。 */
const NEXT_STEP_CUE_DELAY_MS = 900;

/** なぞりの途中の一瞬の違反で、一言と印がちらつかないようにする間。 */
const VIOLATION_MESSAGE_DELAY_MS = 400;

type LineConnectTutorialRecall = {
  id: number;
  progress: LineConnectTutorialProgress;
};

// 布は盤面の外へはみ出すので、上部の進み具合と下の一言に重ならないよう、その分を上下に空ける。
const boardAreaStyle = getBoardAreaStyle(lineConnectTutorialBoard);

function getBoardAreaStyle({ width, height }: LineConnectBoardState) {
  const cellSide = `min(100cqw / ${width}, 100cqh / ${height + LINE_CONNECT_CLOTH_MARGIN * 2}, 5.25rem)`;
  return {
    width: `calc(${cellSide} * ${width})`,
    height: `calc(${cellSide} * ${height})`,
    marginBlock: `calc(${cellSide} * ${LINE_CONNECT_CLOTH_MARGIN})`,
  } satisfies CSSProperties;
}

const lineCount = lineConnectTutorialBoard.pairs.length;
const goalDrawing = lineConnectTutorial.goal().drawing;

export function LineConnectTutorial({
  open,
  playStart,
  initialProgress,
  onClose,
}: LineConnectTutorialProps) {
  const [progress, setProgress] = useState<LineConnectTutorialProgress>(
    () => initialProgress ?? startTutorial(lineConnectTutorial),
  );
  // 1回のなぞりで指が何マスも移ると、描き直しを待たずに続けて手を受ける。次の手を今の進行へ当てるため、進行を同時に持つ。
  const progressRef = useRef(progress);
  const [cueShownProgress, setCueShownProgress] =
    useState<LineConnectTutorialProgress | null>(null);
  const [steppedProgress, setSteppedProgress] =
    useState<LineConnectTutorialProgress | null>(null);
  const [settledViolationProgress, setSettledViolationProgress] =
    useState<LineConnectTutorialProgress | null>(null);
  const [hintRequestedProgress, setHintRequestedProgress] =
    useState<LineConnectTutorialProgress | null>(null);
  const [recall, setRecall] = useState<LineConnectTutorialRecall | null>(null);
  // 受けなかった手や、線がつながった手の残りのなぞりは、次の一言と印を見てから始めさせるため、離すまで受けない。
  const strokeSpentRef = useRef(false);
  const boardAreaRef = useRef<HTMLDivElement>(null);
  const { boardState } = progress;
  const situation = getTutorialSituation(lineConnectTutorial, progress);
  const { step } = situation;
  const playing = progress.phase === "playing";
  const solved = progress.phase === "solved" || progress.phase === "completed";
  const recallId = recall?.progress === progress ? recall.id : null;
  const completedStep =
    steppedProgress === progress
      ? (lineConnectTutorial.steps[progress.stepIndex - 1] ?? null)
      : null;
  const lingering =
    playing && completedStep !== null && cueShownProgress !== progress;
  const violationSettled = settledViolationProgress === progress;
  const hintRequestable = playing && step === null && !progress.violated;
  const hint =
    hintRequestable && hintRequestedProgress === progress
      ? findLineConnectTutorialHint(boardState)
      : null;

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
      () => setSettledViolationProgress(progress),
      VIOLATION_MESSAGE_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [open, progress]);

  function changeProgress(next: LineConnectTutorialProgress): void {
    progressRef.current = next;
    setProgress(next);
  }

  function recallMark(current: LineConnectTutorialProgress): void {
    setRecall((previous) => ({
      id: previous?.progress === current ? previous.id + 1 : 0,
      progress: current,
    }));
  }

  /** 受けた手なら `true` を返す。 */
  function perform(action: LineConnectTutorialAction): boolean {
    const current = progressRef.current;
    const next = performTutorialAction(lineConnectTutorial, current, action);
    if (next === current) {
      return false;
    }
    if (next.stepIndex !== current.stepIndex) {
      setSteppedProgress(next);
    }
    changeProgress(next);
    return true;
  }

  function handleBeginStroke(cell: number): void {
    strokeSpentRef.current = !perform({ type: "begin", cell });
    if (strokeSpentRef.current) {
      recallMark(progressRef.current);
    }
  }

  function handleTraceStroke(steps: readonly BoardTraceStep[]): void {
    if (strokeSpentRef.current) {
      return;
    }
    if (!perform({ type: "trace", steps })) {
      recallMark(progressRef.current);
    }
    strokeSpentRef.current =
      progressRef.current.boardState.drawing.stroke === null;
  }

  function handleEndStroke(): void {
    if (!strokeSpentRef.current) {
      perform({ type: "end" });
    }
    strokeSpentRef.current = false;
  }

  function handleCancelStroke(): void {
    perform({ type: "cancel" });
    strokeSpentRef.current = false;
  }

  function handleMoveSelection(direction: LineConnectDirection): void {
    if (!perform({ type: "move", direction })) {
      recallMark(progressRef.current);
    }
  }

  useLineConnectArrowKeys({
    enabled: open && playing,
    board: lineConnectTutorialBoard,
    lineSelected: boardState.drawing.selectedCell !== null,
    getScope: () => boardAreaRef.current?.closest('[role="dialog"]') ?? null,
    onMoveSelection: handleMoveSelection,
  });

  useLineConnectSoundEffects(
    boardState.notice,
    soundProgressByPhase[progress.phase],
    lineCount,
  );

  const handleClearAnimationComplete = useCallback(() => {
    const completed = completeTutorial(progressRef.current);
    progressRef.current = completed;
    setProgress(completed);
  }, []);

  function restart(): void {
    strokeSpentRef.current = false;
    changeProgress(startTutorial(lineConnectTutorial));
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

  function getShownDrawing(
    scene: TutorialStageBoardIntro["scene"],
    rewindingLines: LineConnectDrawing["lines"] | null,
  ): LineConnectDrawing {
    if (rewindingLines !== null) {
      return { ...goalDrawing, lines: rewindingLines };
    }
    return scene === "goal" ? goalDrawing : boardState.drawing;
  }

  function getCues(): LineConnectCellCue[] {
    if (!playing) {
      return [];
    }
    if (lingering) {
      return getLineConnectTutorialStepRoute(completedStep).map((cell) => ({
        cell,
        kind: "connected",
        id: progress.stepIndex,
      }));
    }
    if (progress.violated) {
      return violationSettled
        ? getLineConnectTutorialLeftoverMarks(situation, boardState).map(
            (cell) => ({ cell, kind: "mark", recallId, pointer: "none" }),
          )
        : [];
    }
    if (hint !== null) {
      return [{ cell: hint.cell, kind: "mark", recallId, pointer: "none" }];
    }
    return getLineConnectTutorialStepMarks(situation, boardState).map(
      ({ cell, swipe }) => ({
        cell,
        kind: "mark",
        recallId,
        pointer: swipe === null ? "none" : { swipe },
      }),
    );
  }

  function getSpotlitCells(): readonly number[] | null {
    if (!playing || lingering || progress.violated) {
      return null;
    }
    const cells =
      hint?.reasonCells ??
      getLineConnectTutorialReasonCells(situation, boardState);
    return cells.length === 0 ? null : cells;
  }

  function getMessage(): TutorialMessage {
    if (lingering) {
      return completedStep.message;
    }
    return (
      hint?.message ??
      getTutorialMessage(lineConnectTutorial, progress, {
        entry: finish.entry,
        violationSettled,
      })
    );
  }

  const spotlitCells = getSpotlitCells();

  function renderBoard({
    scene,
    playing: scenePlaying,
    onSceneEnd,
  }: TutorialStageBoardIntro) {
    return (
      <div
        ref={boardAreaRef}
        className="relative shrink-0"
        style={boardAreaStyle}
      >
        <LineConnectTutorialRewind
          lines={goalDrawing.lines}
          active={scene === "start" && scenePlaying}
          onComplete={onSceneEnd}
        >
          {(rewindingLines) => (
            <LineConnectBoard
              board={lineConnectTutorialBoard}
              drawing={getShownDrawing(scene, rewindingLines)}
              notice={scene === null ? boardState.notice : null}
              solved={rewindingLines === null && (scene === "goal" || solved)}
              clearing={
                (scene === "goal" && scenePlaying) ||
                progress.phase === "solved"
              }
              interactionDisabled={!playing}
              cues={scene === null ? getCues() : []}
              spotlitCells={scene === null ? spotlitCells : null}
              onBeginStroke={handleBeginStroke}
              onTraceStroke={handleTraceStroke}
              onEndStroke={handleEndStroke}
              onCancelStroke={handleCancelStroke}
              onReleaseSelection={() => perform({ type: "release" })}
              onClearAnimationComplete={
                scene === "goal" ? onSceneEnd : handleClearAnimationComplete
              }
            />
          )}
        </LineConnectTutorialRewind>
      </div>
    );
  }

  return (
    <TutorialOverlay
      presentation="stage"
      open={open}
      title={LINE_CONNECT_DISPLAY_NAME}
      pictogramSvg={pictogramSvg}
      background={<LineConnectGround />}
      intro={lineConnectTutorial.intro}
      recap={LINE_CONNECT_TUTORIAL_RECAP}
      message={getMessage()}
      phase={progress.phase}
      spotlighting={spotlitCells !== null}
      progress={
        solved ? 1 : countLineConnectTutorialSolvedLines(boardState) / lineCount
      }
      progressStepCount={lineCount}
      finish={finish}
      renderBoard={renderBoard}
      onIntroEnd={() =>
        changeProgress(finishTutorialIntro(progressRef.current))
      }
      onRestart={handleRestart}
      renderHowToPlayDialog={(control) => (
        <LineConnectHowToPlayDialog {...control} />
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

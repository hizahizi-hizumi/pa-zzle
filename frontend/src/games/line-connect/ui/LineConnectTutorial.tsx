import { useCallback, useRef, useState } from "react";
import {
  type TutorialFinish,
  TutorialOverlay,
  type TutorialPlayStart,
  type TutorialStageBoardIntro,
} from "@/components/TutorialOverlay";
import pictogramSvg from "@/games/line-connect/assets/pictogram.svg?raw";
import { LINE_CONNECT_DISPLAY_NAME } from "@/games/line-connect/display-name";
import type { LineConnectDrawing } from "@/games/line-connect/puzzle/drawing";
import {
  countLineConnectTutorialConnectedLines,
  getLineConnectTutorialMarkedCells,
  LINE_CONNECT_TUTORIAL_RECAP,
  type LineConnectTutorialAction,
  type LineConnectTutorialBoardState,
  type LineConnectTutorialRuleId,
  lineConnectTutorial,
  lineConnectTutorialBoard,
} from "@/games/line-connect/tutorial/tutorial";
import { LineConnectBoard } from "@/games/line-connect/ui/board/LineConnectBoard";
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
  const boardAreaRef = useRef<HTMLDivElement>(null);
  const { boardState } = progress;
  const situation = getTutorialSituation(lineConnectTutorial, progress);
  const playing = progress.phase === "playing";
  const solved = progress.phase === "solved" || progress.phase === "completed";

  function perform(action: LineConnectTutorialAction): void {
    // 1回のなぞりで指が何マスも移ると続けて手を受けるので、直前の手の後の進行へ当てる。
    setProgress((current) =>
      performTutorialAction(lineConnectTutorial, current, action),
    );
  }

  useLineConnectArrowKeys({
    enabled: open && playing,
    board: lineConnectTutorialBoard,
    lineSelected: boardState.drawing.selectedCell !== null,
    getScope: () => boardAreaRef.current?.closest('[role="dialog"]') ?? null,
    onMoveSelection: (direction) => perform({ type: "move", direction }),
  });

  useLineConnectSoundEffects(
    boardState.notice,
    soundProgressByPhase[progress.phase],
    lineCount,
  );

  const handleClearAnimationComplete = useCallback(() => {
    setProgress(completeTutorial);
  }, []);

  function restart(): void {
    setProgress(startTutorial(lineConnectTutorial));
  }

  function handleRestart(): void {
    setProgress(finishTutorialIntro(startTutorial(lineConnectTutorial)));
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

  function renderBoard({
    scene,
    playing: scenePlaying,
    onSceneEnd,
  }: TutorialStageBoardIntro) {
    return (
      <div
        ref={boardAreaRef}
        className="relative aspect-square w-[min(100cqw,100cqh,24rem)]"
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
              markedCells={
                scene === null && playing
                  ? getLineConnectTutorialMarkedCells(situation, boardState)
                  : []
              }
              onBeginStroke={(cell) => perform({ type: "begin", cell })}
              onTraceStroke={(steps) => perform({ type: "trace", steps })}
              onEndStroke={() => perform({ type: "end" })}
              onCancelStroke={() => perform({ type: "cancel" })}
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
      message={getTutorialMessage(lineConnectTutorial, progress, {
        entry: finish.entry,
        violationSettled: true,
      })}
      phase={progress.phase}
      progress={
        solved
          ? 1
          : countLineConnectTutorialConnectedLines(boardState) / lineCount
      }
      progressStepCount={lineCount}
      finish={finish}
      renderBoard={renderBoard}
      onIntroEnd={() => setProgress(finishTutorialIntro)}
      onRestart={handleRestart}
      renderHowToPlayDialog={(control) => (
        <LineConnectHowToPlayDialog {...control} />
      )}
      onClose={handleClose}
    />
  );
}

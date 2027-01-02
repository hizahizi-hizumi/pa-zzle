import {
  type ReactNode,
  useCallback,
  useEffect,
  useEffectEvent,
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
import { UndoButton } from "@/components/UndoButton";
import type { GameProgress } from "@/games/play";
import { TSUME_REVERSI_WHITE_MOVE_DELAY_MS } from "@/games/tsume-reversi/play/use-tsume-reversi-play";
import {
  getTsumeReversiPassedSide,
  getTsumeReversiSessionPhase,
} from "@/games/tsume-reversi/session/session";
import {
  canUndoTsumeReversiTutorial,
  findTsumeReversiTutorialHint,
  isTsumeReversiTutorialLost,
  TSUME_REVERSI_TUTORIAL_PROGRESS_STEP_COUNT,
  type TsumeReversiTutorialAction,
  type TsumeReversiTutorialBoardState,
  type TsumeReversiTutorialRuleId,
  tsumeReversiTutorial,
} from "@/games/tsume-reversi/tutorial/tutorial";
import { TsumeReversiClearAnimation } from "@/games/tsume-reversi/ui/board/clear/TsumeReversiClearAnimation";
import { getTsumeReversiPlacementDurationMs } from "@/games/tsume-reversi/ui/board/stone-flip";
import { TsumeReversiBoard } from "@/games/tsume-reversi/ui/board/TsumeReversiBoard";
import { TsumeReversiHowToPlayDialog } from "@/games/tsume-reversi/ui/TsumeReversiHowToPlayDialog";
import { TsumeReversiTurnStone } from "@/games/tsume-reversi/ui/TsumeReversiTurnStone";
import { tsumeReversiGameIdentity } from "@/games/tsume-reversi/ui/tsume-reversi-game-identity";
import {
  getTsumeReversiShownTurnSide,
  isTsumeReversiInputPaused,
} from "@/games/tsume-reversi/ui/turn-side";
import { usePlacementSettled } from "@/games/tsume-reversi/ui/use-placement-settled";
import { useSettledStuck } from "@/games/tsume-reversi/ui/use-settled-stuck";
import {
  playWhitesRemainedSound,
  useTsumeReversiSoundEffects,
} from "@/games/tsume-reversi/ui/use-tsume-reversi-sound-effects";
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
import { cn } from "@/lib/utils";

type TsumeReversiTutorialProgress = TutorialProgress<
  TsumeReversiTutorialRuleId,
  TsumeReversiTutorialBoardState
>;

type TsumeReversiTutorialProps = {
  open: boolean;
  playStart?: TutorialPlayStart;
  initialProgress?: TsumeReversiTutorialProgress;
  onClose: () => void;
};

/** 手を引く間に、裏返りと休みの揺れを見せ終えてから、次の一言と印へ替えるまで。 */
const STEP_REST_MS = 350;

const goalBoardState = tsumeReversiTutorial.goal();

const soundProgressByPhase = {
  intro: "playing",
  playing: "playing",
  solved: "clearing",
  completed: "result",
} as const satisfies Record<TutorialPhase, GameProgress>;

type CellCue = "mark" | "press" | "acknowledgement";

function renderCellCue(
  cue: CellCue,
  recallId: number | null,
  acknowledgementId: number,
): ReactNode {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-1 rounded-sm"
    >
      {cue === "acknowledgement" ? (
        <TutorialCue
          kind="acknowledgement"
          id={acknowledgementId}
          ground="light"
        />
      ) : cue === "mark" ? (
        <TutorialCue kind="mark" recallId={recallId} ground="light" />
      ) : (
        <TutorialCue
          kind="pointer"
          placement="center"
          recallId={recallId}
          ground="light"
        />
      )}
    </span>
  );
}

/** 石の動きを見せている間は、動き出す前に見せていた一言を保つ。 */
function useHeldMessage(
  message: TutorialMessage,
  held: boolean,
): TutorialMessage {
  const [shownMessage, setShownMessage] = useState(message);
  if (
    !held &&
    (shownMessage.headline !== message.headline ||
      shownMessage.detail !== message.detail)
  ) {
    setShownMessage(message);
  }
  return held ? shownMessage : message;
}

function ignorePress() {}

export function TsumeReversiTutorial({
  open,
  playStart,
  initialProgress,
  onClose,
}: TsumeReversiTutorialProps) {
  const [progress, setProgress] = useState<TsumeReversiTutorialProgress>(
    () => initialProgress ?? startTutorial(tsumeReversiTutorial),
  );
  const [hintRequestedProgress, setHintRequestedProgress] =
    useState<TsumeReversiTutorialProgress | null>(null);
  const [recall, setRecall] = useState<{
    progress: TsumeReversiTutorialProgress;
    id: number;
  } | null>(null);
  const recallIdRef = useRef(0);

  const { boardState } = progress;
  const { session, operation, stage } = boardState;
  const situation = getTutorialSituation(tsumeReversiTutorial, progress);
  const { step } = situation;
  const playing = progress.phase === "playing";
  const boardPhase = getTsumeReversiSessionPhase(session);
  const passedSide = getTsumeReversiPassedSide(session);
  const lost = isTsumeReversiTutorialLost(boardState);
  const undoable =
    playing && canUndoTsumeReversiTutorial(situation, boardState);
  const stuckShown = useSettledStuck(
    boardPhase,
    operation,
    playWhitesRemainedSound,
  );
  useTsumeReversiSoundEffects(operation, soundProgressByPhase[progress.phase]);

  const awaitsPress = playing && boardPhase === "black" && stage === "choosing";
  const resultMessage =
    playing && stage === "reading" ? step?.resultMessage : undefined;
  const hintRequestable = playing && step === null && boardPhase !== "white";
  const hint =
    hintRequestable && hintRequestedProgress === progress
      ? findTsumeReversiTutorialHint(boardState)
      : null;
  const lossShown = boardPhase !== "stuck" || stuckShown;
  const undoCued =
    undoable && ((lost && lossShown) || hint?.target.type === "undo");
  const recallId = recall?.progress === progress ? recall.id : null;

  const finishEntry = playStart ? "home" : "play";
  const placementSettled = usePlacementSettled(boardState);
  const clearingMoveMoving = progress.phase === "solved" && !placementSettled;
  // 画面は段を見て祝うので、全部黒に見えてから段を進める。
  const shownPhase = clearingMoveMoving ? "playing" : progress.phase;
  const message = useHeldMessage(
    resultMessage ??
      hint?.message ??
      getTutorialMessage(tsumeReversiTutorial, progress, {
        entry: finishEntry,
        violationSettled: lossShown,
      }),
    stage === "settling" || clearingMoveMoving,
  );

  const proceed = useEffectEvent(() => perform({ type: "proceed" }));
  const getProceedDelayMs = useEffectEvent(() =>
    boardPhase === "white" || session.lastPlacement === null
      ? TSUME_REVERSI_WHITE_MOVE_DELAY_MS
      : getTsumeReversiPlacementDurationMs(session.lastPlacement, passedSide) +
        STEP_REST_MS,
  );
  // 白が続けて打つときと、待ったで戻した後も間を置き直すよう、進める盤ごとに待つ。
  const sessionToProceed =
    open && playing && (boardPhase === "white" || stage === "settling")
      ? session
      : null;
  useEffect(() => {
    if (sessionToProceed === null) return;

    const timer = window.setTimeout(proceed, getProceedDelayMs());
    return () => window.clearTimeout(timer);
  }, [sessionToProceed]);

  const handleClearAnimationComplete = useCallback(() => {
    setProgress(completeTutorial);
  }, []);

  function perform(action: TsumeReversiTutorialAction): void {
    function performAction(
      current: TsumeReversiTutorialProgress,
    ): TsumeReversiTutorialProgress {
      return performTutorialAction(tsumeReversiTutorial, current, action);
    }

    if (performAction(progress) === progress) {
      recallIdRef.current += 1;
      setRecall({ progress, id: recallIdRef.current });
    }
    // 前の指を離す前に触れたマスは、前のマスを押す前の描画の関数で知らされるので、最新の進み具合から進める。
    setProgress(performAction);
  }

  function reset(): void {
    setHintRequestedProgress(null);
    setRecall(null);
    setProgress(startTutorial(tsumeReversiTutorial));
  }

  function handleRestart(): void {
    reset();
    setProgress(finishTutorialIntro);
  }

  function handleClose(): void {
    reset();
    onClose();
  }

  const finish: TutorialFinish = playStart
    ? {
        entry: "home",
        difficulty: playStart.difficulty,
        onStartPlay() {
          reset();
          playStart.onStart();
        },
      }
    : { entry: "play", onReturnToPlay: handleClose };

  function listCellCues(): ReadonlyMap<number, CellCue> {
    const rightCellIndex = step?.cellIndices[0];
    if (
      stage === "settling" &&
      rightCellIndex !== undefined &&
      session.blackTurns.at(-1)?.cellIndex === rightCellIndex
    ) {
      return new Map([[rightCellIndex, "acknowledgement"]]);
    }
    if (hint?.target.type === "cell") {
      // 指を出すと、そのマスに置いて変わる隣の白を隠す。
      return new Map([[hint.target.cellIndex, "mark"]]);
    }
    if (!awaitsPress || lost || step === null) {
      return new Map();
    }
    const cue = step.cellIndices.length === 1 ? "press" : "mark";
    return new Map(step.cellIndices.map((cellIndex) => [cellIndex, cue]));
  }

  const cellOverlays = new Map(
    Array.from(listCellCues(), ([cellIndex, cue]) => [
      cellIndex,
      renderCellCue(cue, recallId, session.blackTurns.length),
    ]),
  );

  function renderBoard({
    scene,
    playing: introPlaying,
    onSceneEnd,
  }: TutorialStageBoardIntro) {
    const controlsClassName = progress.phase === "intro" && "invisible";
    return (
      // 次に打つ石（盤の一辺の12分の1）と、待ったのボタン（3rem）と上下の余白（1rem）と、盤との間を合わせた高さに収める。
      <div className="flex w-[min(100cqw-1rem,(100cqh-4rem-2*var(--spacing-play-groups))*12/13,28rem)] flex-col items-center gap-play-groups py-2">
        <div className={cn("flex w-full justify-center", controlsClassName)}>
          <TsumeReversiTurnStone
            side={getTsumeReversiShownTurnSide(
              boardPhase,
              operation,
              stuckShown,
            )}
            passedSide={passedSide}
            operation={operation}
          />
        </div>
        <div className="aspect-square w-full">
          <TsumeReversiClearAnimation
            active={progress.phase === "solved"}
            lastMove={session.lastPlacement}
            onComplete={handleClearAnimationComplete}
          >
            <TutorialCrossFadeIntroScene
              scene={scene}
              playing={introPlaying}
              onSceneEnd={onSceneEnd}
            >
              {(showsGoal) =>
                showsGoal ? (
                  <TsumeReversiBoard
                    board={goalBoardState.session.puzzleState}
                    interactionDisabled
                    onPressCell={ignorePress}
                  />
                ) : (
                  <TsumeReversiBoard
                    board={session.puzzleState}
                    lastPlacedCellIndex={
                      session.lastPlacement?.cellIndex ?? null
                    }
                    interactionDisabled={!playing}
                    inputPaused={isTsumeReversiInputPaused(
                      boardPhase,
                      stuckShown,
                    )}
                    remainingWhitesShown={stuckShown}
                    operation={operation}
                    passedSide={passedSide}
                    cellOverlays={cellOverlays}
                    onPressCell={(cellIndex) =>
                      perform({ type: "press", cellIndex })
                    }
                  />
                )
              }
            </TutorialCrossFadeIntroScene>
          </TsumeReversiClearAnimation>
        </div>
        <div className={cn("relative flex rounded-full", controlsClassName)}>
          <UndoButton
            disabled={!undoable}
            onUndo={() => perform({ type: "undo" })}
          />
          {undoCued && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-full"
            >
              <TutorialCue
                kind="pointer"
                placement="center"
                recallId={recallId}
                ground="light"
              />
            </span>
          )}
        </div>
      </div>
    );
  }

  return (
    <TutorialOverlay
      open={open}
      game={tsumeReversiGameIdentity}
      intro={tsumeReversiTutorial.intro}
      recap={tsumeReversiTutorial.rules.map((rule) => rule.label)}
      message={message}
      phase={shownPhase}
      progress={
        shownPhase === "solved" || shownPhase === "completed"
          ? 1
          : progress.stepIndex / TSUME_REVERSI_TUTORIAL_PROGRESS_STEP_COUNT
      }
      progressStepCount={TSUME_REVERSI_TUTORIAL_PROGRESS_STEP_COUNT}
      finish={finish}
      renderBoard={renderBoard}
      onIntroEnd={() => setProgress(finishTutorialIntro)}
      onRestart={handleRestart}
      renderHowToPlayDialog={(control) => (
        <TsumeReversiHowToPlayDialog {...control} />
      )}
      onRequestHint={
        hintRequestable && hint === null && !lost
          ? () => setHintRequestedProgress(progress)
          : null
      }
      onAdvance={resultMessage ? () => perform({ type: "advance" }) : null}
      onClose={handleClose}
    />
  );
}

export const _private = { STEP_REST_MS };

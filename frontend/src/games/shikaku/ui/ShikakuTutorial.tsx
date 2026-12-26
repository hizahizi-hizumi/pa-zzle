import {
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import { TutorialCrossFadeIntroScene } from "@/components/TutorialCrossFadeIntroScene";
import {
  TutorialCue,
  type TutorialCueTraceOffset,
} from "@/components/TutorialCue";
import {
  type TutorialFinish,
  TutorialOverlay,
  type TutorialPlayStart,
  type TutorialStageBoardIntro,
} from "@/components/TutorialOverlay";
import type { GameProgress } from "@/games/play";
import pictogramSvg from "@/games/shikaku/assets/pictogram.svg?raw";
import { SHIKAKU_DISPLAY_NAME } from "@/games/shikaku/display-name";
import type { ShikakuOperation } from "@/games/shikaku/play/shikaku-play-state";
import {
  getShikakuCellPosition,
  type ShikakuRectangle,
} from "@/games/shikaku/puzzle/board";
import { findRemovedShikakuRectangle } from "@/games/shikaku/puzzle/transitions";
import {
  findShikakuTutorialHint,
  findShikakuTutorialViolationFixCellIndex,
  getShikakuTutorialOffStepReply,
  getShikakuTutorialProgressRatio,
  getShikakuTutorialStepTraceCells,
  hasShikakuTutorialViolation,
  SHIKAKU_TUTORIAL_PROGRESS_STEP_COUNT,
  type ShikakuTutorialAction,
  type ShikakuTutorialBoardState,
  type ShikakuTutorialOffStepReply,
  type ShikakuTutorialRuleId,
  type ShikakuTutorialStep,
  type ShikakuTutorialTraceCells,
  shikakuTutorial,
  shikakuTutorialBoard,
  shikakuTutorialRecap,
} from "@/games/shikaku/tutorial/tutorial";
import { listShikakuClearSteps } from "@/games/shikaku/ui/board/clear/clear-steps";
import { ShikakuClearAnimation } from "@/games/shikaku/ui/board/clear/ShikakuClearAnimation";
import { SHIKAKU_CANCEL_KEY } from "@/games/shikaku/ui/board/keyboard-input";
import { isShikakuRoomCell } from "@/games/shikaku/ui/board/room-cell";
import { ShikakuBoard } from "@/games/shikaku/ui/board/ShikakuBoard";
import { ShikakuGround } from "@/games/shikaku/ui/ShikakuGround";
import { ShikakuHowToPlayDialog } from "@/games/shikaku/ui/ShikakuHowToPlayDialog";
import { useAlternatingItem } from "@/games/shikaku/ui/ShikakuTutorial/use-alternating-item";
import { useHasSettled } from "@/games/shikaku/ui/ShikakuTutorial/use-has-settled";
import { shikakuGroundDesign } from "@/games/shikaku/ui/shikaku-ground-design";
import { useShikakuSoundEffects } from "@/games/shikaku/ui/use-shikaku-sound-effects";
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

type ShikakuTutorialProgress = TutorialProgress<
  ShikakuTutorialRuleId,
  ShikakuTutorialBoardState
>;

type ShikakuTutorialProps = {
  open: boolean;
  playStart?: TutorialPlayStart;
  initialProgress?: ShikakuTutorialProgress;
  onClose: () => void;
};

/** 手順に無い手への返し。`id` は、同じ印を濃くし直す目印に使う。 */
type OffStepNotice = {
  progress: ShikakuTutorialProgress;
  id: number;
  reply: ShikakuTutorialOffStepReply | null;
};

type FinishedStep = {
  progress: ShikakuTutorialProgress;
  previous: ShikakuTutorialProgress;
};

type CellCue = {
  cellIndex: number;
  pointed: boolean;
  traceTo?: TutorialCueTraceOffset;
};

type CancelDraft = () => void;

const NEXT_STEP_DELAY_MS = 900;

const VIOLATION_REACTION_DELAY_MS = 500;

/** 自分で探す時間を残してから、「ヒント」と同じ手がかりを出す。 */
const IDLE_HINT_DELAY_MS = 10_000;

const OFF_STEP_REPLY_MS = 6000;

const PLACEMENT_COMPARE_INTERVAL_MS = 1000;

const noPlacements: readonly ShikakuRectangle[] = [];

const { rectangles: goalRectangles } = shikakuTutorial.goal();

const soundProgressByPhase = {
  intro: "playing",
  playing: "playing",
  solved: "clearing",
  completed: "result",
} as const satisfies Record<TutorialPhase, GameProgress>;

/** 印の置き場所の幅と高さに、両側の余白を足してマスの辺にする。 */
function getTraceOffset({
  startCellIndex,
  endCellIndex,
}: ShikakuTutorialTraceCells): TutorialCueTraceOffset {
  const start = getShikakuCellPosition(shikakuTutorialBoard, startCellIndex);
  const end = getShikakuCellPosition(shikakuTutorialBoard, endCellIndex);
  return {
    x: `calc(${end.column - start.column} * (100cqw + 0.5rem))`,
    y: `calc(${end.row - start.row} * (100cqh + 0.5rem))`,
  };
}

function listStepCues(step: ShikakuTutorialStep, drafting: boolean): CellCue[] {
  const cells = getShikakuTutorialStepTraceCells(step);
  const { startCellIndex, endCellIndex } = cells;
  const start = { cellIndex: startCellIndex, pointed: false };
  switch (step.kind) {
    case "traced":
      return [
        ...(drafting
          ? []
          : [{ ...start, pointed: true, traceTo: getTraceOffset(cells) }]),
        { cellIndex: endCellIndex, pointed: false },
      ];
    case "sized":
      return drafting ? [] : [start];
    case "searched":
      return [];
  }
}

/** 上に開いた遊び方の中のキーを、下の盤面のキーとして受けないために使う。 */
function isInSameDialog(
  element: Element | null,
  target: EventTarget | null,
): boolean {
  const dialog = element?.closest('[role="dialog"]');
  const targetDialog =
    target instanceof Element ? target.closest('[role="dialog"]') : null;
  return targetDialog === null || targetDialog === dialog;
}

function renderCues(
  cues: readonly CellCue[],
  boardState: ShikakuTutorialBoardState,
  recallId: number | null,
): Map<number, ReactNode> {
  return new Map(
    cues.map(({ cellIndex, pointed, traceTo }) => [
      cellIndex,
      <span
        key={cellIndex}
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-1 [container-type:size]",
          // 行き先のマスの印に、なぞって着いた指を隠されないようにする。
          pointed && "z-10",
        )}
      >
        <TutorialCue
          {...(pointed
            ? { kind: "pointer", placement: "center", traceTo }
            : { kind: "mark" })}
          recallId={recallId}
          ground={
            isShikakuRoomCell(
              shikakuTutorialBoard,
              boardState.rectangles,
              cellIndex,
            )
              ? "light"
              : "dark"
          }
        />
      </span>,
    ]),
  );
}

export function ShikakuTutorial({
  open,
  playStart,
  initialProgress,
  onClose,
}: ShikakuTutorialProps) {
  const [progress, setProgress] = useState<ShikakuTutorialProgress>(
    () => initialProgress ?? startTutorial(shikakuTutorial),
  );
  const [finishedStep, setFinishedStep] = useState<FinishedStep | null>(null);
  const [offStepNotice, setOffStepNotice] = useState<OffStepNotice | null>(
    null,
  );
  const [lingerEndedProgress, setLingerEndedProgress] =
    useState<ShikakuTutorialProgress | null>(null);
  const [hintRequestedProgress, setHintRequestedProgress] =
    useState<ShikakuTutorialProgress | null>(null);
  const [cancelDraft, setCancelDraft] = useState<CancelDraft | null>(null);
  const [operation, setOperation] = useState<ShikakuOperation | null>(null);
  // 開き直しても同じ知らせとみなされないよう、もう一度始めても数え直さない。
  const operationIdRef = useRef(0);
  const boardFrameRef = useRef<HTMLDivElement>(null);
  const { boardState, phase } = progress;
  const { stepCount } = listShikakuClearSteps(boardState.rectangles);
  const { playDraftSound } = useShikakuSoundEffects(
    operation,
    soundProgressByPhase[phase],
    stepCount,
  );

  const situation = getTutorialSituation(shikakuTutorial, progress);
  const { step } = situation;
  const playing = open && phase === "playing";
  const drafting = cancelDraft !== null;
  const violated = playing && hasShikakuTutorialViolation(boardState);
  const stepJustFinished = playing && finishedStep?.progress === progress;
  const nextStepShown = useHasSettled(
    progress,
    stepJustFinished ? NEXT_STEP_DELAY_MS : null,
  );
  const lingering =
    stepJustFinished && !nextStepShown && lingerEndedProgress !== progress;
  const violationSettled = useHasSettled(
    progress,
    violated && !lingering ? VIOLATION_REACTION_DELAY_MS : null,
  );
  const lastOffStepNotice =
    playing && offStepNotice?.progress === progress ? offStepNotice : null;
  const replyExpired = useHasSettled(
    lastOffStepNotice ?? progress,
    lastOffStepNotice ? OFF_STEP_REPLY_MS : null,
  );
  const notice = replyExpired ? null : lastOffStepNotice;
  const outlinedPlacement = useAlternatingItem(
    notice?.reply?.placements ?? noPlacements,
    PLACEMENT_COMPARE_INTERVAL_MS,
  );
  const searching = step?.kind === "searched";
  const idle = useHasSettled(
    lastOffStepNotice ?? progress,
    playing && !lingering && searching ? IDLE_HINT_DELAY_MS : null,
  );
  const hintRequestable =
    playing && !lingering && !violated && (step === null || searching);
  const hint =
    hintRequestable && (idle || hintRequestedProgress === progress)
      ? findShikakuTutorialHint(boardState)
      : null;

  useEffect(() => {
    if (!open || cancelDraft === null) {
      return;
    }
    // Esc はチュートリアルを閉じる操作でもある。閉じる操作は document で受けられるので、引いている間は先に window で受けて、引くのをやめるのに使う。
    function handleKeyDown(event: KeyboardEvent): void {
      if (
        event.key === SHIKAKU_CANCEL_KEY &&
        isInSameDialog(boardFrameRef.current, event.target)
      ) {
        event.preventDefault();
        event.stopPropagation();
        cancelDraft?.();
      }
    }
    window.addEventListener("keydown", handleKeyDown, { capture: true });
    return () =>
      window.removeEventListener("keydown", handleKeyDown, { capture: true });
  }, [open, cancelDraft]);

  const handleClearAnimationComplete = useCallback(() => {
    setProgress(completeTutorial);
  }, []);

  function listCues(): CellCue[] {
    if (!playing || lingering) {
      return [];
    }
    const fixCellIndex = findShikakuTutorialViolationFixCellIndex(
      situation,
      boardState,
    );
    // 一言が今の手への返しを言っている間は、別の四角を指さない。
    const replying = notice?.reply != null;
    if (fixCellIndex !== null) {
      return violationSettled && !drafting && !replying
        ? [{ cellIndex: fixCellIndex, pointed: true }]
        : [];
    }
    if (step !== null && !searching) {
      return listStepCues(step, drafting);
    }
    return hint && !drafting && !replying
      ? [{ cellIndex: hint.cellIndex, pointed: hint.kind === "remove" }]
      : [];
  }

  function noticeOffStep(reply: ShikakuTutorialOffStepReply | null): void {
    // 求めた手がかりは、次の手で消す。
    setHintRequestedProgress(null);
    setOffStepNotice((current) => ({
      progress,
      id: (current?.id ?? 0) + 1,
      reply,
    }));
  }

  function perform(action: ShikakuTutorialAction): void {
    // 次の手順の一言を読む前の手は受けずに、すぐ一言と印を見せる。
    if (lingering && step !== null) {
      setLingerEndedProgress(progress);
      return;
    }
    const next = performTutorialAction(shikakuTutorial, progress, action);
    if (next === progress) {
      if (step !== null) {
        noticeOffStep(
          getShikakuTutorialOffStepReply(situation, boardState, action),
        );
      }
      return;
    }
    operationIdRef.current += 1;
    setOperation({
      id: operationIdRef.current,
      type: action.type === "draw" ? "drawn" : "removed",
      rectangle:
        action.type === "draw"
          ? (next.boardState.rectangles.at(-1) ?? null)
          : findRemovedShikakuRectangle(
              boardState.rectangles,
              next.boardState.rectangles,
            ),
    });
    if (next.stepIndex !== progress.stepIndex) {
      setFinishedStep({ progress: next, previous: progress });
    }
    setProgress(next);
  }

  function handleRequestHint(): void {
    setOffStepNotice(null);
    setHintRequestedProgress(progress);
  }

  function handleIntroEnd(): void {
    setProgress(finishTutorialIntro);
  }

  function handleRestart(): void {
    setProgress(finishTutorialIntro(startTutorial(shikakuTutorial)));
  }

  function handleClose(): void {
    setProgress(startTutorial(shikakuTutorial));
    onClose();
  }

  const finish: TutorialFinish = playStart
    ? {
        entry: "home",
        difficulty: playStart.difficulty,
        onStartPlay() {
          setProgress(startTutorial(shikakuTutorial));
          playStart.onStart();
        },
      }
    : { entry: "play", onReturnToPlay: handleClose };

  function getMessage(): TutorialMessage {
    if (lingering && finishedStep) {
      return getTutorialMessage(
        shikakuTutorial,
        { ...finishedStep.previous, violated: false },
        { entry: finish.entry, violationSettled },
      );
    }
    return (
      notice?.reply?.message ??
      hint?.message ??
      getTutorialMessage(
        shikakuTutorial,
        { ...progress, violated },
        { entry: finish.entry, violationSettled },
      )
    );
  }

  function renderBoard({
    scene,
    playing: introPlaying,
    onSceneEnd,
  }: TutorialStageBoardIntro) {
    return (
      <div
        ref={boardFrameRef}
        className="aspect-square w-[min(100cqw,100cqh,28rem)] p-5"
      >
        <ShikakuClearAnimation
          active={phase === "solved"}
          stepCount={stepCount}
          onComplete={handleClearAnimationComplete}
        >
          <TutorialCrossFadeIntroScene
            scene={scene}
            playing={introPlaying}
            onSceneEnd={onSceneEnd}
          >
            {(showsGoal) => (
              // 盤面を作り直し、始まりの盤面へ替わる間に、ゴールの部屋を消す動きを見せない。
              <ShikakuBoard
                key={showsGoal ? "goal" : "current"}
                board={shikakuTutorialBoard}
                rectangles={showsGoal ? goalRectangles : boardState.rectangles}
                completed={
                  showsGoal || phase === "solved" || phase === "completed"
                }
                interactionDisabled={phase !== "playing"}
                cellOverlays={renderCues(
                  scene === null ? listCues() : [],
                  boardState,
                  notice?.id ?? null,
                )}
                outlinedRectangle={outlinedPlacement}
                onDrawRectangle={(rectangle) =>
                  perform({ type: "draw", rectangle })
                }
                onRemoveRectangle={(cellIndex) =>
                  perform({ type: "remove", cellIndex })
                }
                onDraftResize={playDraftSound}
                onDraftingChange={(cancel) => setCancelDraft(() => cancel)}
              />
            )}
          </TutorialCrossFadeIntroScene>
        </ShikakuClearAnimation>
      </div>
    );
  }

  return (
    <TutorialOverlay
      presentation="stage"
      open={open}
      title={SHIKAKU_DISPLAY_NAME}
      pictogramSvg={pictogramSvg}
      background={<ShikakuGround />}
      groundDesign={shikakuGroundDesign}
      intro={shikakuTutorial.intro}
      recap={shikakuTutorialRecap}
      message={getMessage()}
      phase={phase}
      progress={getShikakuTutorialProgressRatio(boardState)}
      progressStepCount={SHIKAKU_TUTORIAL_PROGRESS_STEP_COUNT}
      finish={finish}
      renderBoard={renderBoard}
      onIntroEnd={handleIntroEnd}
      onRestart={handleRestart}
      renderHowToPlayDialog={(control) => (
        <ShikakuHowToPlayDialog {...control} />
      )}
      onRequestHint={
        hintRequestable && hint === null ? handleRequestHint : null
      }
      onClose={handleClose}
    />
  );
}

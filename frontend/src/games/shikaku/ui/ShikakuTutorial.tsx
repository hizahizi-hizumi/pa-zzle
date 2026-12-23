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
  type TutorialCueSwipeDirection,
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
import type { ShikakuOperation } from "@/games/shikaku/play/use-shikaku-play";
import { listShikakuRectangleCellIndices } from "@/games/shikaku/puzzle/board";
import {
  describeShikakuTutorialOffStepMove,
  findShikakuTutorialHint,
  findShikakuTutorialViolationFixCellIndex,
  getShikakuTutorialProgressRatio,
  getShikakuTutorialStepTraceCells,
  hasShikakuTutorialViolation,
  SHIKAKU_TUTORIAL_PROGRESS_STEP_COUNT,
  type ShikakuTutorialAction,
  type ShikakuTutorialBoardState,
  type ShikakuTutorialRuleId,
  type ShikakuTutorialStep,
  shikakuTutorial,
  shikakuTutorialBoard,
  shikakuTutorialRecap,
} from "@/games/shikaku/tutorial/tutorial";
import { listShikakuClearSteps } from "@/games/shikaku/ui/board/clear/clear-steps";
import { ShikakuClearAnimation } from "@/games/shikaku/ui/board/clear/ShikakuClearAnimation";
import { SHIKAKU_CANCEL_KEY } from "@/games/shikaku/ui/board/keyboard-input";
import { ShikakuBoard } from "@/games/shikaku/ui/board/ShikakuBoard";
import { ShikakuGround } from "@/games/shikaku/ui/ShikakuGround";
import { ShikakuHowToPlayDialog } from "@/games/shikaku/ui/ShikakuHowToPlayDialog";
import { useHasSettled } from "@/games/shikaku/ui/ShikakuTutorial/use-has-settled";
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
  message: TutorialMessage | null;
};

type FinishedStep = {
  progress: ShikakuTutorialProgress;
  previous: ShikakuTutorialProgress;
};

type CellCue = {
  cellIndex: number;
  pointed: boolean;
  swipe?: TutorialCueSwipeDirection;
};

type CancelDraft = () => void;

const NEXT_STEP_DELAY_MS = 900;

const VIOLATION_REACTION_DELAY_MS = 500;

const IDLE_HINT_DELAY_MS = 4000;

const { rectangles: goalRectangles } = shikakuTutorial.goal();

const soundProgressByPhase = {
  intro: "playing",
  playing: "playing",
  solved: "clearing",
  completed: "result",
} as const satisfies Record<TutorialPhase, GameProgress>;

function listStepCues(
  step: ShikakuTutorialStep,
  { drafting, idle }: { drafting: boolean; idle: boolean },
): CellCue[] {
  const { startCellIndex, endCellIndex } =
    getShikakuTutorialStepTraceCells(step);
  const start = { cellIndex: startCellIndex, pointed: false };
  switch (step.kind) {
    case "traced":
      return [
        ...(drafting
          ? []
          : [{ ...start, pointed: true, swipe: "right" } as const]),
        { cellIndex: endCellIndex, pointed: false },
      ];
    case "sized":
      return drafting ? [] : [start];
    case "searched":
      return idle && !drafting ? [start] : [];
  }
}

function isWrappedCell(
  { rectangles }: ShikakuTutorialBoardState,
  cellIndex: number,
): boolean {
  return rectangles.some(
    (rectangle) =>
      rectangle.wrapIndex !== null &&
      listShikakuRectangleCellIndices(shikakuTutorialBoard, rectangle).includes(
        cellIndex,
      ),
  );
}

function renderCues(
  cues: readonly CellCue[],
  boardState: ShikakuTutorialBoardState,
  recallId: number | null,
): Map<number, ReactNode> {
  return new Map(
    cues.map(({ cellIndex, pointed, swipe }) => [
      cellIndex,
      <span
        key={cellIndex}
        aria-hidden="true"
        className="pointer-events-none absolute inset-1"
      >
        <TutorialCue
          {...(pointed
            ? { kind: "pointer", placement: "center", swipe }
            : { kind: "mark" })}
          recallId={recallId}
          ground={isWrappedCell(boardState, cellIndex) ? "light" : "dark"}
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
  const [hintRequestedProgress, setHintRequestedProgress] =
    useState<ShikakuTutorialProgress | null>(null);
  const [cancelDraft, setCancelDraft] = useState<CancelDraft | null>(null);
  const [operation, setOperation] = useState<ShikakuOperation | null>(null);
  // 開き直しても同じ知らせとみなされないよう、もう一度始めても数え直さない。
  const operationIdRef = useRef(0);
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
  const lingering = stepJustFinished && !nextStepShown;
  const violationSettled = useHasSettled(
    progress,
    violated && !lingering ? VIOLATION_REACTION_DELAY_MS : null,
  );
  const idle = useHasSettled(
    progress,
    playing && !lingering && step?.kind === "searched"
      ? IDLE_HINT_DELAY_MS
      : null,
  );
  const notice = offStepNotice?.progress === progress ? offStepNotice : null;
  const hintRequestable = playing && !lingering && !violated && step === null;
  const hint =
    hintRequestable && hintRequestedProgress === progress
      ? findShikakuTutorialHint(boardState)
      : null;

  useEffect(() => {
    if (!open || cancelDraft === null) {
      return;
    }
    // Esc はチュートリアルを閉じる操作でもある。閉じる操作は document で受けられるので、引いている間は先に window で受けて、引くのをやめるのに使う。
    function handleKeyDown(event: KeyboardEvent): void {
      if (event.key === SHIKAKU_CANCEL_KEY) {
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
    if (fixCellIndex !== null) {
      return violationSettled && !drafting
        ? [{ cellIndex: fixCellIndex, pointed: true }]
        : [];
    }
    if (step !== null) {
      return listStepCues(step, { drafting, idle });
    }
    return hint && !drafting
      ? [{ cellIndex: hint.cellIndex, pointed: hint.kind === "remove" }]
      : [];
  }

  function noticeOffStep(
    next: ShikakuTutorialProgress,
    message: TutorialMessage | null,
  ): void {
    setOffStepNotice((current) => ({
      progress: next,
      id: (current?.id ?? 0) + 1,
      message,
    }));
  }

  function perform(action: ShikakuTutorialAction): void {
    const next = performTutorialAction(shikakuTutorial, progress, action);
    const offStepMessage = describeShikakuTutorialOffStepMove(
      situation,
      boardState,
      action,
    );
    if (offStepMessage !== null || (next === progress && step !== null)) {
      noticeOffStep(next, offStepMessage);
    }
    if (next === progress) {
      return;
    }
    operationIdRef.current += 1;
    setOperation({
      id: operationIdRef.current,
      type: action.type === "draw" ? "drawn" : "removed",
      rectangle:
        action.type === "draw"
          ? (next.boardState.rectangles.at(-1) ?? null)
          : null,
    });
    if (next.stepIndex !== progress.stepIndex) {
      setFinishedStep({ progress: next, previous: progress });
    }
    setProgress(next);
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
      notice?.message ??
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
      <div className="aspect-square w-[min(100cqw,100cqh,28rem)] p-5">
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
              // 盤面を作り直し、始まりの盤面へ替わる間に、ゴールの包みをほどく動きを見せない。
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
        hintRequestable && hint === null
          ? () => setHintRequestedProgress(progress)
          : null
      }
      onClose={handleClose}
    />
  );
}

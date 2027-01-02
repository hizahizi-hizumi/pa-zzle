import { useCallback, useEffect, useRef, useState } from "react";
import { TutorialCrossFadeIntroScene } from "@/components/TutorialCrossFadeIntroScene";
import { TutorialCue } from "@/components/TutorialCue";
import {
  type TutorialFinish,
  TutorialOverlay,
  type TutorialPlayStart,
  type TutorialStageBoardIntro,
} from "@/components/TutorialOverlay";
import type { NurikabeOperation } from "@/games/nurikabe/play/stroke-operation";
import { useNurikabeNoticeClock } from "@/games/nurikabe/play/use-nurikabe-notice-clock";
import type { NurikabeBoard as NurikabeBoardState } from "@/games/nurikabe/puzzle/board";
import {
  isNurikabeClueCell,
  type NurikabeInputMode,
} from "@/games/nurikabe/puzzle/transitions";
import {
  createNurikabeCellViews,
  getNurikabeSessionCellViews,
} from "@/games/nurikabe/session/session";
import {
  describeNurikabeTutorialMiss,
  findNurikabeTutorialHint,
  findNurikabeTutorialNextTarget,
  findNurikabeTutorialViolationFixCell,
  getNurikabeTutorialProgressRatio,
  NURIKABE_TUTORIAL_PROGRESS_STEP_COUNT,
  type NurikabeTutorialAction,
  type NurikabeTutorialBoardState,
  type NurikabeTutorialRuleId,
  type NurikabeTutorialStep,
  nurikabeTutorial,
  showsNurikabeTutorialIslandInput,
} from "@/games/nurikabe/tutorial/tutorial";
import type { NurikabeCellCue } from "@/games/nurikabe/ui/board/cell-cue";
import { NurikabeClearAnimation } from "@/games/nurikabe/ui/board/clear/NurikabeClearAnimation";
import { NurikabeBoard } from "@/games/nurikabe/ui/board/NurikabeBoard";
import { NurikabeHowToPlayDialog } from "@/games/nurikabe/ui/NurikabeHowToPlayDialog";
import { NurikabeIslandInputToggle } from "@/games/nurikabe/ui/NurikabeIslandInputToggle";
import { nurikabeGameIdentity } from "@/games/nurikabe/ui/nurikabe-game-identity";
import { useNurikabeSoundEffects } from "@/games/nurikabe/ui/use-nurikabe-sound-effects";
import type { GameProgress } from "@/games/play";
import type { PressButton } from "@/games/press-button";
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

type NurikabeTutorialProgress = TutorialProgress<
  NurikabeTutorialRuleId,
  NurikabeTutorialBoardState
>;

type NurikabeTutorialProps = {
  open: boolean;
  playStart?: TutorialPlayStart;
  initialProgress?: NurikabeTutorialProgress;
  onClose: () => void;
};

const VIOLATION_MESSAGE_DELAY_MS = 500;

const NEXT_STEP_CUE_DELAY_MS = 900;

const IDLE_HINT_DELAY_MS = 4000;

/** 盤面が変わるまでの間だけ効く状態。指を離すだけでは進行の値が変わっても消さないよう、手の数で見分ける。 */
type UntilNextMove = { moveCount: number };

const soundProgressByPhase = {
  intro: "playing",
  playing: "playing",
  solved: "clearing",
  completed: "result",
} as const satisfies Record<TutorialPhase, GameProgress>;

const {
  session: { problem: clueGrid, puzzleState: goalBoard },
} = nurikabeTutorial.goal();

const goalCells = createNurikabeCellViews(clueGrid, goalBoard);

function toPaintedOperation(
  id: number,
  before: NurikabeBoardState,
  { boardState: { session, lastMove } }: NurikabeTutorialProgress,
): NurikabeOperation | null {
  const { cells } = session.puzzleState;
  const cellCount = cells.filter(
    (cell, cellIndex) => cell !== before.cells[cellIndex],
  ).length;
  return lastMove === null || cellCount === 0
    ? null
    : {
        id,
        type: "painted",
        cell: cells[lastMove.cellIndex] ?? "blank",
        lastCellIndex: lastMove.cellIndex,
        cellCount,
      };
}

export function NurikabeTutorial({
  open,
  playStart,
  initialProgress,
  onClose,
}: NurikabeTutorialProps) {
  const [progress, setProgress] = useState<NurikabeTutorialProgress>(
    () => initialProgress ?? startTutorial(nurikabeTutorial),
  );
  // 1回のなぞりで指が何マスも移ると、描き直しを待たずに続けて手を受けるので、今の進行を同時に持つ。
  const progressRef = useRef(progress);
  const [operation, setOperation] = useState<NurikabeOperation | null>(null);
  // 開き直しても同じ知らせとみなされないよう、もう一度始めても数え直さない。
  const operationIdRef = useRef(0);
  const [settledViolation, setSettledViolation] =
    useState<UntilNextMove | null>(null);
  const [lingerEnded, setLingerEnded] = useState<UntilNextMove | null>(null);
  /** 手が止まるまでの間は、外した手からも測り直す。 */
  const [idled, setIdled] = useState<
    (UntilNextMove & { missId: number | null }) | null
  >(null);
  const [hintRequested, setHintRequested] = useState<UntilNextMove | null>(
    null,
  );
  const [miss, setMiss] = useState<
    (UntilNextMove & { id: number; message: TutorialMessage | null }) | null
  >(null);
  const [finishedStep, setFinishedStep] = useState<
    (UntilNextMove & { step: NurikabeTutorialStep }) | null
  >(null);

  const { boardState, phase, violated } = progress;
  const { moveCount, session, inputMode, lastMove } = boardState;
  const { step } = getTutorialSituation(nurikabeTutorial, progress);
  const playing = phase === "playing";
  const noticeClock = useNurikabeNoticeClock(session);
  const cells = getNurikabeSessionCellViews(session, noticeClock);

  function holds(state: UntilNextMove | null): boolean {
    return state?.moveCount === moveCount;
  }

  // ルールを使った手は、結果と決め手を見比べてから次へ移す。
  const lingeringStep =
    playing &&
    finishedStep !== null &&
    holds(finishedStep) &&
    finishedStep.step.spotlitCells.length > 0 &&
    !holds(lingerEnded)
      ? finishedStep.step
      : null;
  const lingering = lingeringStep !== null;
  const violationSettled = violated && holds(settledViolation);
  const awaitsStepMove =
    playing &&
    step !== null &&
    step.guidance !== "pointed" &&
    !lingering &&
    !violated;
  const hintRequestable = playing && step === null && !lingering && !violated;
  const hint =
    hintRequestable && holds(hintRequested)
      ? findNurikabeTutorialHint(boardState)
      : null;
  const violationFixCell = violationSettled
    ? findNurikabeTutorialViolationFixCell(boardState)
    : null;
  const currentMiss = miss !== null && holds(miss) ? miss : null;
  const recallId = currentMiss?.id ?? null;
  const idle = idled?.missId === recallId && holds(idled);
  const choiceMistaken =
    step?.guidance === "choosing" &&
    !violated &&
    lastMove !== null &&
    step.targets.includes(lastMove.cellIndex);
  const nextPressShown =
    step === null || step.guidance === "pointed" || idle || choiceMistaken;
  const requiredInputMode = findRequiredInputMode();
  const toggleCued =
    requiredInputMode !== null && requiredInputMode !== inputMode;
  const pointedCell = findPointedCell();

  function findRequiredInputMode(): NurikabeInputMode | null {
    if (!playing || lingering || violated) {
      return null;
    }
    if (step === null) {
      return hint?.requiredInputMode ?? null;
    }
    // 切り替えも答えのうちなので、次に押す所を示すまで指さない。
    return step.guidance === "choosing" && !nextPressShown
      ? null
      : step.targetCell;
  }

  function findPointedCell(): number | null {
    if (!playing || lingering) {
      return null;
    }
    if (violationFixCell !== null) {
      return violationFixCell;
    }
    if (step !== null) {
      return step.guidance === "searching" && !idle
        ? null
        : findNurikabeTutorialNextTarget(step, boardState);
    }
    return hint?.cellIndex ?? null;
  }

  useNurikabeSoundEffects(
    operation,
    soundProgressByPhase[phase],
    clueGrid.width,
    clueGrid.height,
    session.puzzleState.cells,
  );

  useEffect(() => {
    if (!open || !violated) {
      return;
    }
    const timer = window.setTimeout(
      // 押し間違えた壁をすぐに消すときに、違反の一言がちらつかないようにする。
      () => setSettledViolation({ moveCount }),
      VIOLATION_MESSAGE_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [open, violated, moveCount]);

  useEffect(() => {
    if (!open || !lingering) {
      return;
    }
    const timer = window.setTimeout(
      () => setLingerEnded({ moveCount }),
      NEXT_STEP_CUE_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [open, lingering, moveCount]);

  useEffect(() => {
    if (!open || !awaitsStepMove || toggleCued) {
      return;
    }
    const timer = window.setTimeout(
      () => setIdled({ moveCount, missId: recallId }),
      IDLE_HINT_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [open, awaitsStepMove, toggleCued, moveCount, recallId]);

  function changeProgress(next: NurikabeTutorialProgress): void {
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

  function takeOperationId(): number {
    operationIdRef.current += 1;
    return operationIdRef.current;
  }

  function answerMiss(cellIndex: number): void {
    const current = progressRef.current;
    const { step: missedStep } = getTutorialSituation(
      nurikabeTutorial,
      current,
    );
    // 手の結果を見せている間は、次の手順の一言がまだ出ていない。
    if (missedStep === null || lingering) {
      return;
    }
    const { lastMove: previousMove } = current.boardState;
    setMiss((previous) => ({
      id: (previous?.id ?? 0) + 1,
      moveCount: current.boardState.moveCount,
      // 塗ったばかりのマスをもう一度押しただけで、今の手順の一言を隠さない。
      message:
        cellIndex === previousMove?.cellIndex
          ? null
          : describeNurikabeTutorialMiss(
              missedStep,
              current.boardState,
              cellIndex,
            ),
    }));
  }

  function perform(action: NurikabeTutorialAction): boolean {
    const current = progressRef.current;
    const next = performTutorialAction(nurikabeTutorial, current, action);
    if (next === current) {
      return false;
    }
    const { step: performedStep } = getTutorialSituation(
      nurikabeTutorial,
      current,
    );
    if (performedStep !== null && next.stepIndex !== current.stepIndex) {
      setFinishedStep({
        step: performedStep,
        moveCount: next.boardState.moveCount,
      });
    }
    changeProgress(next);
    return true;
  }

  function notifyPaintedSince(before: NurikabeTutorialProgress): void {
    const painted = toPaintedOperation(
      takeOperationId(),
      before.boardState.session.puzzleState,
      progressRef.current,
    );
    if (painted !== null) {
      setOperation(painted);
    }
  }

  function handleStartStroke(cellIndex: number, button: PressButton): void {
    const before = progressRef.current;
    if (isNurikabeClueCell(clueGrid, cellIndex)) {
      setOperation({ id: takeOperationId(), type: "rejected", cellIndex });
      answerMiss(cellIndex);
      return;
    }
    const accepted = perform({
      type: "start",
      cellIndex,
      button,
      operatedAt: Date.now(),
    });
    if (!accepted) {
      answerMiss(cellIndex);
      return;
    }
    notifyPaintedSince(before);
  }

  function handleExtendStroke(enteredCellIndices: readonly number[]): void {
    const before = progressRef.current;
    for (const cellIndex of enteredCellIndices) {
      const { session: extended } = progressRef.current.boardState;
      if (extended.stroke === null) {
        break;
      }
      const accepted = perform({
        type: "extend",
        cellIndex,
        operatedAt: Date.now(),
      });
      if (!accepted && extended.puzzleState.cells[cellIndex] === "blank") {
        answerMiss(cellIndex);
      }
    }
    notifyPaintedSince(before);
  }

  function handleEndStroke(): void {
    const before = progressRef.current;
    perform({ type: "end", operatedAt: Date.now() });
    notifyPaintedSince(before);
  }

  function handleCancelStroke(): void {
    perform({ type: "cancel" });
  }

  function handleToggleIslandInput(): void {
    perform({ type: "toggle-island-input" });
    // 切り替えを促した一言が、切り替えた後も残らないようにする。
    setMiss((current) => current && { ...current, message: null });
  }

  function restart(): void {
    setSettledViolation(null);
    setLingerEnded(null);
    setIdled(null);
    setHintRequested(null);
    setMiss(null);
    setFinishedStep(null);
    setOperation(null);
    changeProgress(startTutorial(nurikabeTutorial));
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

  function getMessage(): TutorialMessage {
    if (lingeringStep !== null) {
      return lingeringStep.message;
    }
    if (step !== null && playing && !violationSettled) {
      if (idle || choiceMistaken) {
        return step.idleMessage ?? step.message;
      }
      if (currentMiss?.message) {
        return currentMiss.message;
      }
    }
    return (
      hint?.message ??
      getTutorialMessage(nurikabeTutorial, progress, {
        entry: finish.entry,
        violationSettled,
      })
    );
  }

  function getSpotlitCells(): readonly number[] | null {
    if (!playing) {
      return null;
    }
    const focused =
      hint !== null && hint.reasonCellIndices.length > 0
        ? [hint.cellIndex, ...hint.reasonCellIndices]
        : ((lingeringStep ?? step)?.spotlitCells ?? []);
    const violating = violationSettled
      ? cells.flatMap((view, cellIndex) => (view.violating ? [cellIndex] : []))
      : [];
    const spotlit = [
      ...new Set([
        ...focused,
        ...violating,
        ...(violationFixCell === null ? [] : [violationFixCell]),
      ]),
    ];
    return spotlit.length === 0 ? null : spotlit;
  }

  function getCues(): NurikabeCellCue[] {
    const fitted: NurikabeCellCue[] =
      lastMove?.fitsStep && lastMove.cellIndex !== pointedCell
        ? [{ cellIndex: lastMove.cellIndex, kind: "fitted", id: moveCount }]
        : [];
    if (pointedCell === null) {
      return fitted;
    }
    const pressable = violationFixCell !== null || nextPressShown;
    return [
      ...fitted,
      {
        cellIndex: pointedCell,
        kind: pressable && !toggleCued ? "pointed" : "marked",
        recallId,
      },
    ];
  }

  const spotlitCells = getSpotlitCells();
  const shownStepIndex = progress.stepIndex - (lingering ? 1 : 0);

  function renderBoard({
    scene,
    playing: scenePlaying,
    onSceneEnd,
  }: TutorialStageBoardIntro) {
    const onBoard = scene === null && playing;
    return (
      <div
        className={
          phase === "completed"
            ? "w-[min(100cqw,100cqh-1.5rem,28rem)]"
            : "w-[min(100cqw,100cqh-6.25rem,28rem)]"
        }
      >
        <div className="aspect-square">
          <TutorialCrossFadeIntroScene
            scene={scene}
            playing={scenePlaying}
            onSceneEnd={onSceneEnd}
          >
            {(showsGoal) => (
              <NurikabeClearAnimation
                active={phase === "solved"}
                onComplete={handleClearAnimationComplete}
              >
                <NurikabeBoard
                  width={clueGrid.width}
                  height={clueGrid.height}
                  cells={showsGoal ? goalCells : cells}
                  operation={showsGoal ? null : operation}
                  solved={
                    showsGoal || phase === "solved" || phase === "completed"
                  }
                  interactionDisabled={!onBoard}
                  cues={onBoard ? getCues() : []}
                  spotlitCells={onBoard ? spotlitCells : null}
                  onStartStroke={handleStartStroke}
                  onExtendStroke={handleExtendStroke}
                  onEndStroke={handleEndStroke}
                  onCancelStroke={handleCancelStroke}
                />
              </NurikabeClearAnimation>
            )}
          </TutorialCrossFadeIntroScene>
        </div>
        {phase === "completed" ? null : (
          // 解き終えて盤面が縮むときは、押す物が無いので外す。
          <div
            className={cn(
              // 切り替えを指す指が、下の一言に重ならないだけ空ける。
              "flex justify-end pt-4 pb-3",
              showsNurikabeTutorialIslandInput(shownStepIndex)
                ? "animate-in fade-in-0 duration-(--duration-slow) motion-reduce:animate-none"
                : "invisible",
            )}
          >
            <NurikabeIslandInputToggle
              inputMode={inputMode}
              disabled={!playing}
              overlay={
                toggleCued ? (
                  <span
                    aria-hidden="true"
                    data-island-input-cue=""
                    className="pointer-events-none absolute inset-0 rounded-[inherit]"
                  >
                    <TutorialCue
                      kind="pointer"
                      placement="center"
                      recallId={recallId}
                      ground="light"
                    />
                  </span>
                ) : null
              }
              onToggle={handleToggleIslandInput}
            />
          </div>
        )}
      </div>
    );
  }

  return (
    <TutorialOverlay
      open={open}
      game={nurikabeGameIdentity}
      intro={nurikabeTutorial.intro}
      recap={nurikabeTutorial.rules.map(({ label }) => label)}
      message={getMessage()}
      phase={phase}
      spotlighting={spotlitCells !== null}
      progress={
        phase === "solved" || phase === "completed"
          ? 1
          : getNurikabeTutorialProgressRatio(boardState)
      }
      progressStepCount={NURIKABE_TUTORIAL_PROGRESS_STEP_COUNT}
      finish={finish}
      renderBoard={renderBoard}
      onIntroEnd={handleIntroEnd}
      onRestart={handleRestart}
      renderHowToPlayDialog={(control) => (
        <NurikabeHowToPlayDialog {...control} />
      )}
      onRequestHint={
        hintRequestable && hint === null
          ? () => setHintRequested({ moveCount })
          : null
      }
      onClose={handleClose}
    />
  );
}

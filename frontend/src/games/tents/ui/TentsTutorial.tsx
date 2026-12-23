import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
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
import type { GameProgress } from "@/games/play";
import pictogramSvg from "@/games/tents/assets/pictogram.svg?raw";
import { TENTS_DISPLAY_NAME } from "@/games/tents/display-name";
import {
  createTentsOperation,
  type TentsOperation,
} from "@/games/tents/play/use-tents-play";
import { createTentsBoardView } from "@/games/tents/session/session";
import {
  findTentsTutorialHint,
  findTentsTutorialViolationFix,
  getTentsTutorialBoardView,
  getTentsTutorialProgressRatio,
  listTentsTutorialOpenCandidates,
  TENTS_TUTORIAL_TENT_COUNT,
  type TentsTutorialAction,
  type TentsTutorialBoardState,
  type TentsTutorialFocus,
  type TentsTutorialRuleId,
  tentsTutorial,
  tentsTutorialBoard,
} from "@/games/tents/tutorial/tutorial";
import { getTentsClearStepCount } from "@/games/tents/ui/board/clear/clear-steps";
import { TentsClearAnimation } from "@/games/tents/ui/board/clear/TentsClearAnimation";
import { STATE_MARK_DELAY_MS } from "@/games/tents/ui/board/state-mark-timing";
import { TentsBoard } from "@/games/tents/ui/board/TentsBoard";
import { TentsGround } from "@/games/tents/ui/TentsGround";
import { TentsHowToPlayDialog } from "@/games/tents/ui/TentsHowToPlayDialog";
import { useTentsSoundEffects } from "@/games/tents/ui/use-tents-sound-effects";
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

type TentsTutorialProgress = TutorialProgress<
  TentsTutorialRuleId,
  TentsTutorialBoardState
>;

type TentsTutorialProps = {
  open: boolean;
  playStart?: TutorialPlayStart;
  initialProgress?: TentsTutorialProgress;
  onClose: () => void;
};

/** 張ったテントを見てから、次の手順の一言と印へ替えるまでの時間。 */
const NEXT_STEP_DELAY_MS = 900;
/** 押すマスを探させる手順で、手が止まってから、選ばせるマスに印を付けるまでの時間。 */
const IDLE_MARK_DELAY_MS = 6000;

const goalBoardView = createTentsBoardView(
  tentsTutorialBoard,
  tentsTutorial.goal().placements,
);

const soundProgressByPhase = {
  intro: "playing",
  playing: "playing",
  solved: "clearing",
  completed: "result",
} as const satisfies Record<TutorialPhase, GameProgress>;

const clearStepCount = getTentsClearStepCount(TENTS_TUTORIAL_TENT_COUNT);
const recap = tentsTutorial.rules.map(({ label }) => label);

function renderCueOverlay(cue: ReactNode): ReactNode {
  return (
    <span
      key="cue"
      aria-hidden="true"
      data-cell-cue=""
      className="pointer-events-none absolute inset-1"
    >
      {cue}
    </span>
  );
}

export function TentsTutorial({
  open,
  playStart,
  initialProgress,
  onClose,
}: TentsTutorialProps) {
  const [progress, setProgress] = useState<TentsTutorialProgress>(
    () => initialProgress ?? startTutorial(tentsTutorial),
  );
  /** 手順を終えた手の前の進み具合。次の手順へ替えるまでの間、前の一言を見せ続ける。 */
  const [finishedStep, setFinishedStep] = useState<{
    progress: TentsTutorialProgress;
    previous: TentsTutorialProgress;
  } | null>(null);
  /** 手順に無い手を打った回数。同じ印をもう一度目立たせる目印に使う。 */
  const [recall, setRecall] = useState<{
    progress: TentsTutorialProgress;
    id: number;
  } | null>(null);
  const [idleProgress, setIdleProgress] =
    useState<TentsTutorialProgress | null>(null);
  const [hintedProgress, setHintedProgress] =
    useState<TentsTutorialProgress | null>(null);
  const [settledViolationProgress, setSettledViolationProgress] =
    useState<TentsTutorialProgress | null>(null);
  const [operation, setOperation] = useState<TentsOperation | null>(null);
  // 開き直しても同じ知らせとみなされないよう、もう一度始めても数え直さない。
  const operationIdRef = useRef(0);
  const sweepBaseRef = useRef<TentsTutorialProgress | null>(null);

  const { boardState, phase, violated } = progress;
  const playing = phase === "playing";
  const finished = phase === "solved" || phase === "completed";
  const situation = getTutorialSituation(tentsTutorial, progress);
  const lingering = playing && finishedStep?.progress === progress;
  const step = lingering ? null : situation.step;
  const recalled = recall?.progress === progress;
  const violationSettled = violated && settledViolationProgress === progress;
  const searching = playing && step?.guidance === "search" && !violated;
  const hintRequestable =
    playing && !lingering && situation.step === null && !violated;
  const hint =
    hintRequestable && hintedProgress === progress
      ? findTentsTutorialHint(boardState)
      : null;

  // 次の手順の決まりの知らせも、一言と一緒に替える。
  const { earnedRuleIds } =
    lingering && finishedStep
      ? getTutorialSituation(tentsTutorial, finishedStep.previous)
      : situation;
  const boardView = useMemo(
    () => getTentsTutorialBoardView({ step: null, earnedRuleIds }, boardState),
    [earnedRuleIds, boardState],
  );

  useTentsSoundEffects(operation, soundProgressByPhase[phase], clearStepCount);

  // 草にする途中で通るテントの違反では、一言を替えない。
  useEffect(() => {
    if (!open || !violated) {
      return;
    }
    const timer = window.setTimeout(
      () => setSettledViolationProgress(progress),
      STATE_MARK_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [open, violated, progress]);

  useEffect(() => {
    if (!open || !lingering) {
      return;
    }
    const timer = window.setTimeout(
      () => setFinishedStep(null),
      NEXT_STEP_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [open, lingering]);

  useEffect(() => {
    if (!open || !searching) {
      return;
    }
    const timer = window.setTimeout(
      () => setIdleProgress(progress),
      IDLE_MARK_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [open, searching, progress]);

  const handleClearAnimationComplete = useCallback(() => {
    setProgress(completeTutorial);
  }, []);

  function recallStep(): void {
    setRecall((current) => ({
      progress,
      id: current?.progress === progress ? current.id + 1 : 0,
    }));
  }

  function applyProgress(next: TentsTutorialProgress): void {
    if (next.boardState.placements !== boardState.placements) {
      operationIdRef.current += 1;
      setOperation(
        createTentsOperation(
          operationIdRef.current,
          boardState.placements,
          next.boardState.placements,
        ),
      );
    }
    if (next.stepIndex !== progress.stepIndex) {
      setFinishedStep({ progress: next, previous: progress });
    }
    setProgress(next);
  }

  function perform(action: TentsTutorialAction): void {
    const next = performTutorialAction(tentsTutorial, progress, action);
    if (next !== progress) {
      applyProgress(next);
    } else if (situation.step !== null) {
      recallStep();
    }
  }

  // 指を戻すと草も戻るよう、なぞっている間はいつもなぞり始める前の盤面から生やし直す。
  function sweepGrass(cellIndices: readonly number[]): void {
    if (situation.step !== null) {
      if (sweepBaseRef.current === null) {
        sweepBaseRef.current = progress;
        recallStep();
      }
      return;
    }
    sweepBaseRef.current ??= progress;
    const next = performTutorialAction(tentsTutorial, sweepBaseRef.current, {
      type: "sweep",
      cellIndices,
    });
    const unchanged = next.boardState.placements.every(
      (placement, cellIndex) => placement === boardState.placements[cellIndex],
    );
    if (!unchanged) {
      applyProgress(next);
    }
  }

  function endSweep(): void {
    sweepBaseRef.current = null;
  }

  function cancelSweep(): void {
    if (sweepBaseRef.current && situation.step === null) {
      setProgress(sweepBaseRef.current);
      setOperation(null);
    }
    endSweep();
  }

  function restart(): void {
    sweepBaseRef.current = null;
    setOperation(null);
    setFinishedStep(null);
    setRecall(null);
    setIdleProgress(null);
    setHintedProgress(null);
    setSettledViolationProgress(null);
    setProgress(startTutorial(tentsTutorial));
  }

  // ゴールはもう見せたので、入口を通さずに最初の手順から始める。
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

  function getMessage(): TutorialMessage {
    if (recalled && step?.offStepMessage && !violated) {
      return step.offStepMessage;
    }
    return (
      hint?.message ??
      getTutorialMessage(
        tentsTutorial,
        lingering && finishedStep ? finishedStep.previous : progress,
        { entry: finish.entry, violationSettled },
      )
    );
  }

  function listCellCues(): (readonly [number, ReactNode])[] {
    if (!playing) {
      return [];
    }
    if (lingering) {
      const { lastCellIndex } = boardState;
      return lastCellIndex === null
        ? []
        : [
            [
              lastCellIndex,
              <TutorialCue
                key="fitted"
                kind="acknowledgement"
                id={progress.stepIndex}
                ground="light"
              />,
            ],
          ];
    }
    const recallId = recalled ? recall.id : null;
    const pointedCell = violated
      ? violationSettled
        ? findTentsTutorialViolationFix(situation, boardState)
        : null
      : step?.guidance === "point"
        ? step.targetCellIndex
        : (hint?.cellIndex ?? null);
    if (pointedCell !== null) {
      return [
        [
          pointedCell,
          <TutorialCue
            key="pointer"
            kind="pointer"
            placement="center"
            recallId={recallId}
            ground="light"
          />,
        ],
      ];
    }
    const marked =
      step !== null &&
      !violated &&
      (step.guidance === "choose" || recalled || idleProgress === progress);
    return marked
      ? listTentsTutorialOpenCandidates(step, boardState).map((cellIndex) => [
          cellIndex,
          <TutorialCue
            key="mark"
            kind="mark"
            recallId={recallId}
            ground="light"
          />,
        ])
      : [];
  }

  function getSpotlight(): TentsTutorialFocus | null {
    if (!playing) {
      return null;
    }
    const shownStep =
      lingering && finishedStep
        ? getTutorialSituation(tentsTutorial, finishedStep.previous).step
        : step;
    return shownStep?.focus ?? hint?.focus ?? null;
  }

  const spotlight = getSpotlight();
  const cellOverlays: ReadonlyMap<number, ReactNode> = new Map(
    listCellCues().map(([cellIndex, cue]) => [
      cellIndex,
      renderCueOverlay(cue),
    ]),
  );

  function renderBoard({
    scene,
    playing: introPlaying,
    onSceneEnd,
  }: TutorialStageBoardIntro) {
    return (
      <div className="aspect-square w-[min(100cqw,100cqh,28rem)]">
        <TentsClearAnimation
          active={phase === "solved"}
          stepCount={clearStepCount}
          onComplete={handleClearAnimationComplete}
        >
          <TutorialCrossFadeIntroScene
            scene={scene}
            playing={introPlaying}
            onSceneEnd={onSceneEnd}
          >
            {(showsGoal) => (
              <TentsBoard
                board={showsGoal ? goalBoardView : boardView}
                operation={showsGoal ? null : operation}
                completed={showsGoal || finished}
                interactionDisabled={!playing}
                spotlight={showsGoal ? null : spotlight}
                cellOverlays={showsGoal ? undefined : cellOverlays}
                onCycleCell={(cellIndex, direction) =>
                  perform({ type: "cycle", cellIndex, direction })
                }
                onPlaceCell={(cellIndex, placement) =>
                  perform({ type: "place", cellIndex, placement })
                }
                onSweepGrass={sweepGrass}
                onSweepEnd={endSweep}
                onSweepCancel={cancelSweep}
              />
            )}
          </TutorialCrossFadeIntroScene>
        </TentsClearAnimation>
      </div>
    );
  }

  return (
    <TutorialOverlay
      presentation="stage"
      open={open}
      title={TENTS_DISPLAY_NAME}
      pictogramSvg={pictogramSvg}
      background={<TentsGround />}
      intro={tentsTutorial.intro}
      recap={recap}
      message={getMessage()}
      phase={phase}
      spotlighting={spotlight !== null}
      progress={finished ? 1 : getTentsTutorialProgressRatio(boardState)}
      progressStepCount={TENTS_TUTORIAL_TENT_COUNT}
      finish={finish}
      renderBoard={renderBoard}
      onIntroEnd={() => setProgress(finishTutorialIntro)}
      onRestart={handleRestart}
      onRequestHint={
        hintRequestable && hint === null
          ? () => setHintedProgress(progress)
          : null
      }
      renderHowToPlayDialog={(control) => <TentsHowToPlayDialog {...control} />}
      onClose={handleClose}
    />
  );
}

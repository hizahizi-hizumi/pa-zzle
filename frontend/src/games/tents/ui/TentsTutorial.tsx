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
  describeTentsTutorialFreePlay,
  findTentsTutorialHint,
  findTentsTutorialViolation,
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
import { TentsClearAnimation } from "@/games/tents/ui/board/clear/TentsClearAnimation";
import { STATE_MARK_DELAY_MS } from "@/games/tents/ui/board/state-mark-timing";
import { TentsBoard } from "@/games/tents/ui/board/TentsBoard";
import { campColorStyle } from "@/games/tents/ui/camp-colors";
import { TentsGround } from "@/games/tents/ui/TentsGround";
import { TentsHowToPlayDialog } from "@/games/tents/ui/TentsHowToPlayDialog";
import { tentsGroundDesign } from "@/games/tents/ui/tents-ground-design";
import { useDuskSkip } from "@/games/tents/ui/use-dusk-skip";
import {
  playTreeRustleSound,
  useTentsSoundEffects,
} from "@/games/tents/ui/use-tents-sound-effects";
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
  /** 手順に無い手を打った回数。同じ印や合図をもう一度見せる目印に使う。 */
  const [recall, setRecall] = useState<{
    progress: TentsTutorialProgress;
    lingering: boolean;
    id: number;
  } | null>(null);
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
  const { duskSkipped, skipDusk } = useDuskSkip(finished);
  const situation = getTutorialSituation(tentsTutorial, progress);
  const lingering = playing && finishedStep?.progress === progress;
  const step = lingering ? null : situation.step;
  const recalled =
    recall?.progress === progress && recall.lingering === lingering;
  const violationSettled = violated && settledViolationProgress === progress;
  const hintRequestable =
    playing && !lingering && situation.step === null && !violated;
  const hint =
    hintRequestable && hintedProgress === progress
      ? findTentsTutorialHint(boardState)
      : null;

  const settledViolation = violationSettled
    ? findTentsTutorialViolation(situation, boardState)
    : null;

  // 次の手順の決まりの知らせも、一言と一緒に替える。
  const { step: shownStep, earnedRuleIds } =
    lingering && finishedStep
      ? getTutorialSituation(tentsTutorial, finishedStep.previous)
      : situation;
  const boardView = useMemo(
    () => getTentsTutorialBoardView({ step: null, earnedRuleIds }, boardState),
    [earnedRuleIds, boardState],
  );

  const stopClearSound = useTentsSoundEffects(
    operation,
    soundProgressByPhase[phase],
    TENTS_TUTORIAL_TENT_COUNT,
  );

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
    if (!open || finishedStep === null) {
      return;
    }
    const timer = window.setTimeout(
      () =>
        setFinishedStep((current) =>
          current === finishedStep ? null : current,
        ),
      NEXT_STEP_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [open, finishedStep]);

  const handleClearAnimationComplete = useCallback(() => {
    setProgress(completeTutorial);
  }, []);

  // 手の結果を見せている間は正しい手の合図を、手順の間はその手順の印を、もう一度見せる。
  function recallStep(): void {
    if (situation.step === null) {
      return;
    }
    setRecall({ progress, lingering, id: recalled ? recall.id + 1 : 0 });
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
    // 次の手順の一言を見せる前に、その手順の外れの違反を見せない。
    const mistakenBeforeStep =
      lingering &&
      situation.step !== null &&
      next.stepIndex === progress.stepIndex;
    if (next !== progress && !mistakenBeforeStep) {
      applyProgress(next);
    } else {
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
    if (hint !== null) {
      return hint.message;
    }
    // 赤くなるのを待つ間は、草へ進む途中かもしれないので、一言を替えない。
    if (playing && !lingering && situation.step === null && !violationSettled) {
      return describeTentsTutorialFreePlay(situation, boardState);
    }
    return getTutorialMessage(
      tentsTutorial,
      lingering && finishedStep ? finishedStep.previous : progress,
      { entry: finish.entry, violationSettled },
    );
  }

  function listCellCues(): (readonly [number, ReactNode])[] {
    if (!playing) {
      return [];
    }
    if (lingering) {
      return shownStep === null
        ? []
        : [
            [
              shownStep.targetCellIndex,
              <TutorialCue
                key="fitted"
                kind="acknowledgement"
                id={recalled ? recall.id + 1 : 0}
                ground="light"
              />,
            ],
          ];
    }
    const recallId = recalled ? recall.id : null;
    const [onlyCandidate, ...otherCandidates] =
      step?.candidateCellIndices ?? [];
    const pointedCell = violated
      ? (settledViolation?.fixCellIndex ?? null)
      : otherCandidates.length === 0
        ? (onlyCandidate ?? hint?.cellIndex ?? null)
        : null;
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
    return step === null || violated
      ? []
      : listTentsTutorialOpenCandidates(step, boardState).map((cellIndex) => [
          cellIndex,
          <TutorialCue
            key="mark"
            kind="mark"
            recallId={recallId}
            ground="light"
          />,
        ]);
  }

  function getSpotlight(): TentsTutorialFocus | null {
    if (!playing) {
      return null;
    }
    const focus = shownStep?.focus ?? hint?.focus ?? null;
    if (focus === null || settledViolation === null) {
      return focus;
    }
    const violationFocus = settledViolation.focus;
    return {
      cellIndices: [...focus.cellIndices, ...violationFocus.cellIndices],
      rows: [...focus.rows, ...violationFocus.rows],
      columns: [...focus.columns, ...violationFocus.columns],
    };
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
          tentCount={TENTS_TUTORIAL_TENT_COUNT}
          onSkip={() => {
            stopClearSound();
            skipDusk();
          }}
          onComplete={handleClearAnimationComplete}
        >
          <TutorialCrossFadeIntroScene
            scene={scene}
            playing={introPlaying}
            onSceneEnd={onSceneEnd}
          >
            {(showsGoal) => (
              <div className="relative size-full">
                {showsGoal && (
                  <span
                    aria-hidden="true"
                    // 入口のゴールは、昼の野原に置いた、暮れたキャンプ場の1枚の絵として見せる。
                    className="absolute -inset-x-1 top-0 -bottom-1 rounded-sm bg-(--camp-twilight)"
                    style={campColorStyle}
                  />
                )}
                <div className="relative size-full">
                  <TentsBoard
                    board={showsGoal ? goalBoardView : boardView}
                    operation={showsGoal ? null : operation}
                    completed={showsGoal || finished}
                    interactionDisabled={!playing}
                    spotlight={showsGoal ? null : spotlight}
                    cellOverlays={scene === null ? cellOverlays : undefined}
                    onCycleCell={(cellIndex, direction) =>
                      perform({ type: "cycle", cellIndex, direction })
                    }
                    onPlaceCell={(cellIndex, placement) =>
                      perform({ type: "place", cellIndex, placement })
                    }
                    onPressTree={() => {
                      playTreeRustleSound();
                      recallStep();
                    }}
                    onSweepGrass={sweepGrass}
                    onSweepEnd={endSweep}
                    onSweepCancel={cancelSweep}
                  />
                </div>
              </div>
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
      background={<TentsGround dusk={finished} duskSkipped={duskSkipped} />}
      groundDesign={tentsGroundDesign}
      intro={tentsTutorial.intro}
      recap={recap}
      message={getMessage()}
      phase={phase}
      spotlighting={spotlight !== null}
      progress={
        finished ? 1 : getTentsTutorialProgressRatio(situation, boardState)
      }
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

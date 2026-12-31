import {
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { BoardClearAnimation } from "@/components/BoardClearAnimation";
import { TutorialCrossFadeIntroScene } from "@/components/TutorialCrossFadeIntroScene";
import { TutorialCue } from "@/components/TutorialCue";
import {
  type TutorialFinish,
  TutorialOverlay,
  type TutorialPlayStart,
  type TutorialStageBoardIntro,
} from "@/components/TutorialOverlay";
import { TutorialSpotlight } from "@/components/TutorialSpotlight";
import type { LightsOffOperation } from "@/games/lights-off/play/use-lights-off-play";
import { listLightsOffAffectedCells } from "@/games/lights-off/puzzle/rules";
import {
  findLightsOffTutorialHint,
  getLightsOffTutorialLights,
  LIGHTS_OFF_TUTORIAL_PROGRESS_STEP_COUNT,
  type LightsOffTutorialBoardState,
  type LightsOffTutorialRuleId,
  lightsOffTutorial,
  lightsOffTutorialBoard,
  listLightsOffTutorialStepCells,
} from "@/games/lights-off/tutorial/tutorial";
import { LightsOffBoard } from "@/games/lights-off/ui/board/LightsOffBoard";
import { LightsOffHowToPlayDialog } from "@/games/lights-off/ui/LightsOffHowToPlayDialog";
import { lightsOffGameIdentity } from "@/games/lights-off/ui/lights-off-game-identity";
import { useLightsOffSoundEffects } from "@/games/lights-off/ui/use-lights-off-sound-effects";
import type { GameProgress } from "@/games/play";
import {
  completeTutorial,
  finishTutorialIntro,
  getTutorialMessage,
  getTutorialSituation,
  performTutorialAction,
  startTutorial,
  type TutorialPhase,
  type TutorialProgress,
} from "@/games/tutorial";

type LightsOffTutorialProgress = TutorialProgress<
  LightsOffTutorialRuleId,
  LightsOffTutorialBoardState
>;

type LightsOffTutorialProps = {
  open: boolean;
  playStart?: TutorialPlayStart;
  initialProgress?: LightsOffTutorialProgress;
  onClose: () => void;
};

/** 押したマスの周りの明かりが変わったのを見届けてから、次の一言と、押すマスの示し方へ替える。 */
const NEXT_STEP_DELAY_MS = 900;

/** 一言を読み、形から押すマスを探し始めるのを待ってから、押すマスを指す。 */
const IDLE_CUE_DELAY_MS = 8000;

const soundProgressByPhase = {
  intro: "playing",
  playing: "playing",
  solved: "clearing",
  completed: "result",
} as const satisfies Record<TutorialPhase, GameProgress>;

const goalBoardState = lightsOffTutorial.goal();

type TutorialBoardCues = {
  cuedCellIndices: readonly number[];
  recallId: number | null;
  acknowledgedCellIndex: number | null;
  spotlitCellIndices: readonly number[];
};

function createCellOverlays({
  cuedCellIndices,
  recallId,
  acknowledgedCellIndex,
  spotlitCellIndices,
}: TutorialBoardCues): ReadonlyMap<number, ReactNode> {
  const cellIndices = new Set([
    ...cuedCellIndices,
    ...spotlitCellIndices,
    ...(acknowledgedCellIndex === null ? [] : [acknowledgedCellIndex]),
  ]);
  return new Map(
    [...cellIndices].map((cellIndex) => [
      cellIndex,
      <span
        key="tutorial"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
      >
        <TutorialSpotlight
          active={spotlitCellIndices.includes(cellIndex)}
          className="inset-0"
        />
        {cuedCellIndices.includes(cellIndex) && (
          <span data-cell-cue="" className="absolute inset-1">
            {cuedCellIndices.length === 1 ? (
              <TutorialCue
                kind="pointer"
                placement="center"
                recallId={recallId}
                ground="light"
              />
            ) : (
              <TutorialCue kind="mark" recallId={recallId} ground="light" />
            )}
          </span>
        )}
        {cellIndex === acknowledgedCellIndex && (
          <span className="absolute inset-1">
            <TutorialCue
              kind="acknowledgement"
              id={acknowledgedCellIndex}
              ground="light"
            />
          </span>
        )}
      </span>,
    ]),
  );
}

export function LightsOffTutorial({
  open,
  playStart,
  initialProgress,
  onClose,
}: LightsOffTutorialProps) {
  const [progress, setProgress] = useState<LightsOffTutorialProgress>(
    () => initialProgress ?? startTutorial(lightsOffTutorial),
  );
  // 前の指を離す前に触れたマスは、前のマスを押す前の描画の関数で知らされるので、描いた進み具合ではなく最新の進み具合から進める。
  const latestProgressRef = useRef(progress);
  useLayoutEffect(() => {
    latestProgressRef.current = progress;
  }, [progress]);
  const [finishedStep, setFinishedStep] = useState<{
    progress: LightsOffTutorialProgress;
    previous: LightsOffTutorialProgress;
  } | null>(null);
  const [lingerEndedProgress, setLingerEndedProgress] =
    useState<LightsOffTutorialProgress | null>(null);
  // 手の結果を見せている間に押されたことを、描き直す前の関数からも見分ける。
  const lingeringProgressRef = useRef<LightsOffTutorialProgress | null>(null);
  const [idleProgress, setIdleProgress] =
    useState<LightsOffTutorialProgress | null>(null);
  const [hintRequestedProgress, setHintRequestedProgress] =
    useState<LightsOffTutorialProgress | null>(null);
  const [recall, setRecall] = useState<{
    progress: LightsOffTutorialProgress;
    id: number;
  } | null>(null);

  const [operation, setOperation] = useState<LightsOffOperation | null>(null);
  // 開き直しても同じ操作とみなされないよう、もう一度始めても数え直さない。
  const operationIdRef = useRef(0);
  const recallIdRef = useRef(0);

  useLightsOffSoundEffects(operation, soundProgressByPhase[progress.phase]);

  const { boardState } = progress;
  const { step } = getTutorialSituation(lightsOffTutorial, progress);
  const playing = progress.phase === "playing";
  const lingering =
    playing &&
    finishedStep?.progress === progress &&
    lingerEndedProgress !== progress;
  const shownProgress = lingering ? finishedStep.previous : progress;
  const hintRequestable = playing && step === null && !lingering;
  const hint =
    hintRequestable && hintRequestedProgress === progress
      ? findLightsOffTutorialHint(boardState)
      : null;
  const guidedStep = playing && !lingering ? step : null;
  const shownStep = playing
    ? getTutorialSituation(lightsOffTutorial, shownProgress).step
    : null;
  const { strayCellIndex } = boardState;
  const searching =
    guidedStep !== null && !guidedStep.pointed && strayCellIndex === null;
  const cues: TutorialBoardCues = {
    cuedCellIndices: listCuedCells(),
    recallId: recall?.progress === progress ? recall.id : null,
    acknowledgedCellIndex: lingering ? (operation?.cellIndex ?? null) : null,
    spotlitCellIndices:
      shownStep === null
        ? (hint?.shapeCellIndices ?? [])
        : [
            ...shownStep.shapeCellIndices,
            ...(strayCellIndex === null
              ? []
              : listLightsOffAffectedCells(
                  lightsOffTutorialBoard,
                  strayCellIndex,
                )),
          ],
  };

  const spotlighting = cues.spotlitCellIndices.length > 0;

  function listCuedCells(): readonly number[] {
    if (guidedStep === null) {
      return hint?.cellIndices ?? [];
    }
    if (strayCellIndex !== null) {
      return [strayCellIndex];
    }
    return guidedStep.pointed || idleProgress === progress
      ? listLightsOffTutorialStepCells(guidedStep, boardState)
      : [];
  }

  useEffect(() => {
    if (!open || !lingering) {
      return;
    }
    const timer = window.setTimeout(() => {
      lingeringProgressRef.current = null;
      setLingerEndedProgress(progress);
    }, NEXT_STEP_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [open, progress, lingering]);

  useEffect(() => {
    if (!open || !searching) {
      return;
    }
    const timer = window.setTimeout(
      () => setIdleProgress(progress),
      IDLE_CUE_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [open, progress, searching]);

  const handleClearAnimationComplete = useCallback(() => {
    setProgress(completeTutorial);
  }, []);

  function handlePressCell(cellIndex: number): void {
    const current = latestProgressRef.current;
    const next = performTutorialAction(lightsOffTutorial, current, {
      cellIndex,
    });
    if (next === current) {
      if (getTutorialSituation(lightsOffTutorial, current).step !== null) {
        recallIdRef.current += 1;
        setRecall({ progress: current, id: recallIdRef.current });
      }
      return;
    }
    // 次の一言をまだ見せていない間の、次の手順に無い手は、伝えていない読みの間違いになるので受けない。
    if (next.violated && lingeringProgressRef.current === current) {
      return;
    }
    operationIdRef.current += 1;
    setOperation({ id: operationIdRef.current, cellIndex });
    if (next.stepIndex !== current.stepIndex) {
      lingeringProgressRef.current = next;
      setFinishedStep({ progress: next, previous: current });
    }
    setProgress(next);
  }

  function reset(): void {
    lingeringProgressRef.current = null;
    setFinishedStep(null);
    setLingerEndedProgress(null);
    setIdleProgress(null);
    setHintRequestedProgress(null);
    setRecall(null);
    setOperation(null);
    setProgress(startTutorial(lightsOffTutorial));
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

  function renderBoard({
    scene,
    playing: introPlaying,
    onSceneEnd,
  }: TutorialStageBoardIntro) {
    return (
      <div className="aspect-square w-[min(100cqw,100cqh,28rem)] p-2">
        <BoardClearAnimation
          active={progress.phase === "solved"}
          onComplete={handleClearAnimationComplete}
        >
          <TutorialCrossFadeIntroScene
            scene={scene}
            playing={introPlaying}
            onSceneEnd={onSceneEnd}
          >
            {(showsGoal) => (
              <LightsOffBoard
                board={lightsOffTutorialBoard}
                lights={getLightsOffTutorialLights(
                  showsGoal ? goalBoardState : boardState,
                )}
                interactionDisabled={showsGoal || !playing}
                operation={showsGoal ? null : operation}
                cellOverlays={showsGoal ? undefined : createCellOverlays(cues)}
                spotlighting={spotlighting && !showsGoal}
                completed={
                  showsGoal ||
                  progress.phase === "solved" ||
                  progress.phase === "completed"
                }
                onPressCell={handlePressCell}
              />
            )}
          </TutorialCrossFadeIntroScene>
        </BoardClearAnimation>
      </div>
    );
  }

  const message =
    hint?.message ??
    getTutorialMessage(lightsOffTutorial, shownProgress, {
      entry: finish.entry,
      violationSettled: true,
    });

  return (
    <TutorialOverlay
      open={open}
      game={lightsOffGameIdentity}
      intro={lightsOffTutorial.intro}
      recap={lightsOffTutorial.rules.map((rule) => rule.label)}
      message={message}
      spotlighting={spotlighting}
      phase={progress.phase}
      progress={
        progress.phase === "solved" || progress.phase === "completed"
          ? 1
          : progress.stepIndex / LIGHTS_OFF_TUTORIAL_PROGRESS_STEP_COUNT
      }
      progressStepCount={LIGHTS_OFF_TUTORIAL_PROGRESS_STEP_COUNT}
      finish={finish}
      renderBoard={renderBoard}
      onSkipClear={handleClearAnimationComplete}
      onIntroEnd={() => setProgress(finishTutorialIntro)}
      onRestart={handleRestart}
      renderHowToPlayDialog={(control) => (
        <LightsOffHowToPlayDialog {...control} />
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

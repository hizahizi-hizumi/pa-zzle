import {
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import { TutorialCrossFadeIntroScene } from "@/components/TutorialCrossFadeIntroScene";
import { TutorialCue, type TutorialCueGround } from "@/components/TutorialCue";
import {
  type TutorialFinish,
  TutorialOverlay,
  type TutorialPlayStart,
  type TutorialStageBoardIntro,
} from "@/components/TutorialOverlay";
import { TutorialSpotlight } from "@/components/TutorialSpotlight";
import { LIGHT_UP_DISPLAY_NAME } from "@/games/light-up/display-name";
import {
  getLightUpOperationType,
  type LightUpOperation,
} from "@/games/light-up/play/use-light-up-play";
import type { LightUpPlacement } from "@/games/light-up/puzzle/board";
import type { LightUpCycleDirection } from "@/games/light-up/puzzle/transitions";
import type { LightUpCellView } from "@/games/light-up/session/session";
import {
  findLightUpTutorialHint,
  findLightUpTutorialViolationFixCellIndex,
  getLightUpTutorialCellViews,
  getLightUpTutorialGoalCellViews,
  getLightUpTutorialProgressRatio,
  getLightUpTutorialStepCellIndices,
  isLightUpTutorialOffStepMove,
  LIGHT_UP_TUTORIAL_BOARD_SIZE,
  LIGHT_UP_TUTORIAL_PROGRESS_STEP_COUNT,
  type LightUpTutorialAction,
  type LightUpTutorialBoardState,
  type LightUpTutorialRuleId,
  lightUpTutorial,
  listLightUpTutorialViolatingCellIndices,
} from "@/games/light-up/tutorial/tutorial";
import { listLightUpClearSteps } from "@/games/light-up/ui/board/clear/clear-steps";
import { LightUpClearAnimation } from "@/games/light-up/ui/board/clear/LightUpClearAnimation";
import { LightUpBoard } from "@/games/light-up/ui/board/LightUpBoard";
import { LightUpGround } from "@/games/light-up/ui/LightUpGround";
import { LightUpHowToPlayDialog } from "@/games/light-up/ui/LightUpHowToPlayDialog";
import { lightUpGroundDesign } from "@/games/light-up/ui/light-up-ground-design";
import { lightUpPictogram } from "@/games/light-up/ui/light-up-pictogram";
import { useLightUpSoundEffects } from "@/games/light-up/ui/use-light-up-sound-effects";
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

// 印の白い縁が、マスを囲む白い壁の線とつながって見えないよう、線との間に床の色を残す。
const cellCueClassName =
  "pointer-events-none absolute inset-[calc(var(--light-up-wall-line-inset)+4px)]";

type LightUpTutorialProps = {
  open: boolean;
  playStart?: TutorialPlayStart;
  initialProgress?: LightUpTutorialProgress;
  onClose: () => void;
};

type LightUpTutorialProgress = TutorialProgress<
  LightUpTutorialRuleId,
  LightUpTutorialBoardState
>;

const NEXT_STEP_CUE_DELAY_MS = 900;

const IDLE_HINT_DELAY_MS = 4000;

const goalCellViews = getLightUpTutorialGoalCellViews();

const soundProgressByPhase = {
  intro: "playing",
  playing: "playing",
  solved: "clearing",
  completed: "result",
} as const satisfies Record<TutorialPhase, GameProgress>;

type LightUpTutorialRejection = {
  /** 続けて押されても応え直すよう、押されるたびに増やす。 */
  id: number;
  /** `recall` は印を濃くし直し、`off-step` は一言で返す。 */
  kind: "recall" | "off-step";
  progress: LightUpTutorialProgress;
};

function getCueGround(view: LightUpCellView | undefined): TutorialCueGround {
  return view?.lit ? "light" : "dark";
}

export function LightUpTutorial({
  open,
  playStart,
  initialProgress,
  onClose,
}: LightUpTutorialProps) {
  const [progress, setProgress] = useState<LightUpTutorialProgress>(
    () => initialProgress ?? startTutorial(lightUpTutorial),
  );
  const [rejection, setRejection] = useState<LightUpTutorialRejection | null>(
    null,
  );
  const [idleProgress, setIdleProgress] =
    useState<LightUpTutorialProgress | null>(null);
  const [hintRequestedProgress, setHintRequestedProgress] =
    useState<LightUpTutorialProgress | null>(null);
  // 置いたカメラの視界を見せる間は、一言と印も終えた手順のままにする。
  const [finishedStep, setFinishedStep] = useState<{
    progress: LightUpTutorialProgress;
    previous: LightUpTutorialProgress;
  } | null>(null);
  const [lingerEndedProgress, setLingerEndedProgress] =
    useState<LightUpTutorialProgress | null>(null);
  const [operation, setOperation] = useState<LightUpOperation | null>(null);
  // 開き直しても同じ知らせとみなされないよう、もう一度始めても数え直さない。
  const operationIdRef = useRef(0);
  const rejectionIdRef = useRef(0);

  const situation = getTutorialSituation(lightUpTutorial, progress);
  const { boardState } = progress;
  const lingering =
    progress.phase === "playing" &&
    finishedStep?.progress === progress &&
    lingerEndedProgress !== progress;
  const shownProgress =
    lingering && finishedStep ? finishedStep.previous : progress;
  const shownSituation = getTutorialSituation(lightUpTutorial, shownProgress);
  const shownStep = shownSituation.step;
  // 終えた手順を見せる間は、次の手順で伝えるルールの知らせ（ちょうどの数字の薄さなど）をまだ出さない。
  const cellViews = getLightUpTutorialCellViews(shownSituation, boardState);
  const guiding = situation.step !== null;
  const playing = progress.phase === "playing";

  const searching =
    playing &&
    !lingering &&
    situation.step !== null &&
    situation.step.markedCellIndices.length === 0;
  const idle = searching && idleProgress === progress;
  const hintRequestable =
    playing && !guiding && !lingering && !progress.violated;
  const hint =
    hintRequestable && hintRequestedProgress === progress
      ? findLightUpTutorialHint(situation, boardState)
      : null;
  // 印のある手順では、直すカメラも印の中にあるので、別に印を付けない。
  const fixCueShown =
    playing &&
    progress.violated &&
    (situation.step === null || situation.step.markedCellIndices.length === 0);
  const violationFixCellIndex = fixCueShown
    ? findLightUpTutorialViolationFixCellIndex(situation, boardState)
    : null;

  const stepCellIndices =
    playing && !lingering && guiding && (!searching || idle)
      ? getLightUpTutorialStepCellIndices(situation, boardState)
      : [];
  const cueCellIndices =
    violationFixCellIndex !== null
      ? [violationFixCellIndex]
      : hint
        ? [hint.cellIndex]
        : stepCellIndices;
  // 印の付いた候補から選ばせる手順は、指を添えずに自分で選ばせる。
  const pointed = cueCellIndices.length === 1;
  // 違反が残る間の手順に無い手は、一言を直し方のまま保つので、直すカメラの指を濃くし直して応える。
  const recallId =
    rejection?.progress === progress &&
    (rejection.kind === "recall" || progress.violated)
      ? rejection.id
      : null;

  const clearStepCount = listLightUpClearSteps(
    LIGHT_UP_TUTORIAL_BOARD_SIZE,
    cellViews,
  ).stepCount;
  useLightUpSoundEffects(
    operation,
    soundProgressByPhase[progress.phase],
    clearStepCount,
  );

  useEffect(() => {
    if (!open || !lingering) {
      return;
    }
    const timer = window.setTimeout(
      () => setLingerEndedProgress(progress),
      NEXT_STEP_CUE_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [open, progress, lingering]);

  useEffect(() => {
    if (!open || !searching) {
      return;
    }
    const timer = window.setTimeout(
      () => setIdleProgress(progress),
      IDLE_HINT_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [open, progress, searching]);

  const handleClearAnimationComplete = useCallback(() => {
    setProgress(completeTutorial);
  }, []);

  function handleIntroEnd(): void {
    setProgress(finishTutorialIntro);
  }

  function reject(kind: LightUpTutorialRejection["kind"]): void {
    rejectionIdRef.current += 1;
    setRejection({ id: rejectionIdRef.current, kind, progress });
  }

  function perform(action: LightUpTutorialAction): void {
    if (!playing) {
      return;
    }
    const next = performTutorialAction(lightUpTutorial, progress, action);
    if (next === progress) {
      if (guiding) {
        reject(
          isLightUpTutorialOffStepMove(situation, boardState, action)
            ? "off-step"
            : "recall",
        );
      }
      return;
    }
    const placement = next.boardState.placements[action.cellIndex] ?? null;
    operationIdRef.current += 1;
    setOperation({
      id: operationIdRef.current,
      type: getLightUpOperationType(placement),
      cellIndex: action.cellIndex,
    });
    if (next.stepIndex !== progress.stepIndex) {
      setFinishedStep({ progress: next, previous: progress });
    }
    setRejection(null);
    setProgress(next);
  }

  function handleCycleCell(
    cellIndex: number,
    direction: LightUpCycleDirection,
  ): void {
    perform({ type: "cycle", cellIndex, direction });
  }

  function handlePlaceCell(
    cellIndex: number,
    placement: LightUpPlacement,
  ): void {
    perform({ type: "place", cellIndex, placement });
  }

  function restart(): void {
    setRejection(null);
    setIdleProgress(null);
    setHintRequestedProgress(null);
    setFinishedStep(null);
    setLingerEndedProgress(null);
    setOperation(null);
    setProgress(startTutorial(lightUpTutorial));
  }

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

  function getSpotlitCellIndices(): number[] | null {
    if (!playing) {
      return null;
    }
    const stepReasons =
      shownStep && shownStep.reasonCellIndices.length > 0
        ? [...shownStep.markedCellIndices, ...shownStep.reasonCellIndices]
        : [];
    const hintCells =
      hint && hint.reasonCellIndices.length > 0
        ? [hint.cellIndex, ...hint.reasonCellIndices]
        : [];
    const violating = progress.violated
      ? listLightUpTutorialViolatingCellIndices(situation, boardState)
      : [];
    const cellIndices = [
      ...new Set([...stepReasons, ...hintCells, ...violating]),
    ];
    return cellIndices.length === 0 ? null : cellIndices;
  }
  const spotlitCellIndices = getSpotlitCellIndices();

  function renderCellOverlays(): Map<number, ReactNode> {
    const overlays = new Map<number, ReactNode>();
    const fitted =
      boardState.lastMove?.fitsStep === true ? boardState.lastMove : null;
    const cellIndices = new Set([
      ...cueCellIndices,
      ...(spotlitCellIndices ?? []),
      ...(fitted ? [fitted.cellIndex] : []),
    ]);
    for (const cellIndex of cellIndices) {
      const ground = getCueGround(cellViews[cellIndex]);
      const cued = cueCellIndices.includes(cellIndex);
      overlays.set(
        cellIndex,
        <>
          <TutorialSpotlight
            active={spotlitCellIndices?.includes(cellIndex) ?? false}
            className="inset-0"
          />
          {fitted?.cellIndex === cellIndex && (
            <span
              aria-hidden="true"
              data-cell-cue="fitted"
              className={cellCueClassName}
            >
              <TutorialCue
                kind="acknowledgement"
                id={boardState.moveCount}
                ground={ground}
              />
            </span>
          )}
          {cued && (
            <span
              aria-hidden="true"
              data-cell-cue="hint"
              className={cellCueClassName}
            >
              {pointed ? (
                <TutorialCue
                  kind="pointer"
                  placement="center"
                  recallId={recallId}
                  ground={ground}
                />
              ) : (
                <TutorialCue kind="mark" recallId={recallId} ground={ground} />
              )}
            </span>
          )}
        </>,
      );
    }
    return overlays;
  }

  function renderBoard({
    scene,
    playing: introPlaying,
    onSceneEnd,
  }: TutorialStageBoardIntro) {
    return (
      <div className="aspect-square w-[min(100cqw,100cqh,28rem)] p-2">
        <LightUpClearAnimation
          active={progress.phase === "solved"}
          stepCount={clearStepCount}
          onComplete={handleClearAnimationComplete}
        >
          <TutorialCrossFadeIntroScene
            scene={scene}
            playing={introPlaying}
            onSceneEnd={onSceneEnd}
          >
            {(showsGoal) => (
              <LightUpBoard
                size={LIGHT_UP_TUTORIAL_BOARD_SIZE}
                cells={showsGoal ? goalCellViews : cellViews}
                operation={showsGoal ? null : operation}
                completed={
                  showsGoal ||
                  progress.phase === "solved" ||
                  progress.phase === "completed"
                }
                interactionDisabled={progress.phase !== "playing"}
                cellOverlays={
                  // 完成演出と完成した盤面に、最後の手の合図を残さない。
                  showsGoal || scene !== null || !playing
                    ? undefined
                    : renderCellOverlays()
                }
                spotlightArea={scene === null && spotlitCellIndices !== null}
                onCycleCell={handleCycleCell}
                onPlaceCell={handlePlaceCell}
              />
            )}
          </TutorialCrossFadeIntroScene>
        </LightUpClearAnimation>
      </div>
    );
  }

  const finish: TutorialFinish = playStart
    ? {
        entry: "home",
        difficulty: playStart.difficulty,
        onStartPlay: handleStartPlay,
      }
    : { entry: "play", onReturnToPlay: handleClose };

  // 手順を終えた手の前に残っていた違反はもう直っているので、結果を見せる間は違反の一言に替えない。
  const baseMessage =
    lingering && shownStep
      ? shownStep.message
      : getTutorialMessage(lightUpTutorial, progress, {
          entry: finish.entry,
          violationSettled: true,
        });
  const offStepMessage =
    rejection?.kind === "off-step" &&
    rejection.progress === progress &&
    !progress.violated
      ? (situation.step?.offStepMessage ?? null)
      : null;
  const message: TutorialMessage =
    offStepMessage ?? hint?.message ?? baseMessage;

  return (
    <TutorialOverlay
      presentation="stage"
      open={open}
      title={LIGHT_UP_DISPLAY_NAME}
      pictogram={lightUpPictogram}
      background={<LightUpGround />}
      groundDesign={lightUpGroundDesign}
      intro={lightUpTutorial.intro}
      recap={lightUpTutorial.rules.map((rule) => rule.label)}
      message={message}
      phase={progress.phase}
      spotlighting={spotlitCellIndices !== null}
      progress={
        playing || progress.phase === "intro"
          ? getLightUpTutorialProgressRatio(boardState)
          : 1
      }
      progressStepCount={LIGHT_UP_TUTORIAL_PROGRESS_STEP_COUNT}
      finish={finish}
      renderBoard={renderBoard}
      onIntroEnd={handleIntroEnd}
      onRestart={handleRestart}
      renderHowToPlayDialog={(control) => (
        <LightUpHowToPlayDialog {...control} />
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

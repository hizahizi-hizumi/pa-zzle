import {
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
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
import type { LightsOffOperation } from "@/games/lights-off/play/use-lights-off-play";
import {
  findLightsOffTutorialHintCell,
  getLightsOffTutorialLights,
  LIGHTS_OFF_TUTORIAL_PROGRESS_STEP_COUNT,
  type LightsOffTutorialBoardState,
  type LightsOffTutorialRuleId,
  lightsOffTutorial,
  lightsOffTutorialBoard,
} from "@/games/lights-off/tutorial/tutorial";
import { LightsOffClearAnimation } from "@/games/lights-off/ui/board/clear/LightsOffClearAnimation";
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

/** 押したマスの周りの明かりが変わったのを見届けてから、次の一言と印へ替える。 */
const NEXT_STEP_DELAY_MS = 900;

const soundProgressByPhase = {
  intro: "playing",
  playing: "playing",
  solved: "clearing",
  completed: "result",
} as const satisfies Record<TutorialPhase, GameProgress>;

const goalBoardState = lightsOffTutorial.goal();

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
  const lingering = playing && finishedStep?.progress === progress;
  const shownProgress = lingering ? finishedStep.previous : progress;
  const hintRequestable = playing && step === null && !lingering;
  const hintShown = hintRequestable && hintRequestedProgress === progress;
  const cueCellIndex =
    !playing || lingering
      ? null
      : (step?.pressedCellIndex ??
        (hintShown ? findLightsOffTutorialHintCell(boardState) : null));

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
    operationIdRef.current += 1;
    setOperation({
      id: operationIdRef.current,
      cellIndex,
      marked: next.boardState.presses[cellIndex] === true,
    });
    if (next.stepIndex !== current.stepIndex) {
      setFinishedStep({ progress: next, previous: current });
    }
    setProgress(next);
  }

  function reset(): void {
    setFinishedStep(null);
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

  function renderCue(): ReadonlyMap<number, ReactNode> {
    return cueCellIndex === null
      ? new Map()
      : new Map([
          [
            cueCellIndex,
            <span
              key="cue"
              aria-hidden="true"
              data-cell-cue=""
              className="pointer-events-none absolute inset-0"
            >
              <TutorialCue
                kind="pointer"
                placement="center"
                recallId={recall?.progress === progress ? recall.id : null}
                ground="light"
              />
            </span>,
          ],
        ]);
  }

  function renderBoard({
    scene,
    playing: introPlaying,
    onSceneEnd,
  }: TutorialStageBoardIntro) {
    return (
      <div className="aspect-square w-[min(100cqw,100cqh,28rem)] p-2">
        <LightsOffClearAnimation
          active={progress.phase === "solved"}
          onComplete={handleClearAnimationComplete}
        >
          <TutorialCrossFadeIntroScene
            scene={scene}
            playing={introPlaying}
            onSceneEnd={onSceneEnd}
          >
            {(showsGoal) => {
              const shownState = showsGoal ? goalBoardState : boardState;
              return (
                <LightsOffBoard
                  board={lightsOffTutorialBoard}
                  lights={getLightsOffTutorialLights(shownState)}
                  presses={shownState.presses}
                  interactionDisabled={showsGoal || !playing}
                  operation={showsGoal ? null : operation}
                  completed={
                    showsGoal ||
                    progress.phase === "solved" ||
                    progress.phase === "completed"
                  }
                  cellOverlays={showsGoal ? undefined : renderCue()}
                  onPressCell={handlePressCell}
                />
              );
            }}
          </TutorialCrossFadeIntroScene>
        </LightsOffClearAnimation>
      </div>
    );
  }

  return (
    <TutorialOverlay
      open={open}
      game={lightsOffGameIdentity}
      intro={lightsOffTutorial.intro}
      recap={lightsOffTutorial.rules.map((rule) => rule.label)}
      message={getTutorialMessage(lightsOffTutorial, shownProgress, {
        entry: finish.entry,
        violationSettled: true,
      })}
      phase={progress.phase}
      progress={
        progress.phase === "solved" || progress.phase === "completed"
          ? 1
          : progress.stepIndex / LIGHTS_OFF_TUTORIAL_PROGRESS_STEP_COUNT
      }
      progressStepCount={LIGHTS_OFF_TUTORIAL_PROGRESS_STEP_COUNT}
      finish={finish}
      renderBoard={renderBoard}
      onIntroEnd={() => setProgress(finishTutorialIntro)}
      onRestart={handleRestart}
      renderHowToPlayDialog={(control) => (
        <LightsOffHowToPlayDialog {...control} />
      )}
      onRequestHint={
        hintRequestable && !hintShown
          ? () => setHintRequestedProgress(progress)
          : null
      }
      onClose={handleClose}
    />
  );
}

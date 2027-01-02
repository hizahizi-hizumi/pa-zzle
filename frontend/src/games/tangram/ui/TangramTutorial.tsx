import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useClearHold } from "@/components/clear-hold";
import { TutorialCrossFadeIntroScene } from "@/components/TutorialCrossFadeIntroScene";
import {
  type TutorialFinish,
  TutorialOverlay,
  type TutorialPlayStart,
  type TutorialStageBoardIntro,
} from "@/components/TutorialOverlay";
import type { GameProgress } from "@/games/play";
import {
  describeTangramOperation,
  type TangramOperation,
} from "@/games/tangram/play/operation";
import type { TangramAction } from "@/games/tangram/puzzle/transitions";
import {
  findTangramTutorialHint,
  getTangramTutorialProgressRatio,
  guideTangramTutorialStep,
  TANGRAM_TUTORIAL_PROGRESS_STEP_COUNT,
  type TangramTutorialBoardState,
  type TangramTutorialGuide,
  type TangramTutorialRuleId,
  tangramTutorial,
  tangramTutorialBoard,
} from "@/games/tangram/tutorial/tutorial";
import { tangramClearHold } from "@/games/tangram/ui/board/clear/clear-timing";
import { solvedViewByProgress } from "@/games/tangram/ui/board/clear/solved-view";
import { TangramBoard } from "@/games/tangram/ui/board/TangramBoard";
import { TangramHowToPlayDialog } from "@/games/tangram/ui/TangramHowToPlayDialog";
import { CornerCue } from "@/games/tangram/ui/TangramTutorial/CornerCue";
import { OperationCue } from "@/games/tangram/ui/TangramTutorial/OperationCue";
import { TargetCue } from "@/games/tangram/ui/TangramTutorial/TargetCue";
import { tangramGameIdentity } from "@/games/tangram/ui/tangram-game-identity";
import { useTangramSoundEffects } from "@/games/tangram/ui/use-tangram-sound-effects";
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

type TangramTutorialProgress = TutorialProgress<
  TangramTutorialRuleId,
  TangramTutorialBoardState
>;

type TangramTutorialProps = {
  open: boolean;
  playStart?: TutorialPlayStart;
  initialProgress?: TangramTutorialProgress;
  onClose: () => void;
};

/** 受け付けなかった操作。 */
type OffStep = {
  /** 続けて外れた手にも応え直すよう、そのたびに増やす。 */
  id: number;
  progress: TangramTutorialProgress;
};

/** 手順を終えた手の結果を見届けてから、次の一言と印へ替える。 */
const FINISHED_STEP_HOLD_MS = 700;

const progressByPhase = {
  intro: "playing",
  playing: "playing",
  solved: "clearing",
  completed: "result",
} as const satisfies Record<TutorialPhase, GameProgress>;

const { puzzleState: goalState } = tangramTutorial.goal();

export function TangramTutorial({
  open,
  playStart,
  initialProgress,
  onClose,
}: TangramTutorialProps) {
  const [progress, setProgress] = useState<TangramTutorialProgress>(
    () => initialProgress ?? startTutorial(tangramTutorial),
  );
  // 持ち上げたピースを回すキーは、戻す・回すの2つの操作を続けて知らせるので、描き直す前でも最新の進み具合から進める。
  const latestProgressRef = useRef(progress);
  useLayoutEffect(() => {
    latestProgressRef.current = progress;
  }, [progress]);
  const [offStep, setOffStep] = useState<OffStep | null>(null);
  const offStepIdRef = useRef(0);
  const [hintedProgress, setHintedProgress] =
    useState<TangramTutorialProgress | null>(null);
  const [finishedStep, setFinishedStep] = useState<{
    progress: TangramTutorialProgress;
    previous: TangramTutorialProgress;
  } | null>(null);
  const [holding, setHolding] = useState(false);
  const [operation, setOperation] = useState<TangramOperation | null>(null);
  const operationIdRef = useRef(0);

  const playing = progress.phase === "playing";
  const lingering = playing && finishedStep?.progress === progress;
  const shownProgress = lingering ? finishedStep.previous : progress;
  const { step } = getTutorialSituation(tangramTutorial, progress);
  const recallId = offStep?.progress === progress ? offStep.id : null;
  const guide = getGuide();

  const handleClearAnimationComplete = useCallback(
    () => setProgress(completeTutorial),
    [],
  );
  useTangramSoundEffects(operation, progressByPhase[progress.phase]);
  useClearHold(
    progress.phase === "solved",
    tangramClearHold,
    handleClearAnimationComplete,
  );
  const handleHoldingChange = useCallback(
    (cancelHolding: (() => void) | null) => setHolding(cancelHolding !== null),
    [],
  );

  useEffect(() => {
    if (!open || !lingering) {
      return;
    }
    const timer = window.setTimeout(
      () => setFinishedStep(null),
      FINISHED_STEP_HOLD_MS,
    );
    return () => window.clearTimeout(timer);
  }, [open, lingering]);

  function getGuide(): TangramTutorialGuide | null {
    if (!playing || lingering) {
      return null;
    }
    if (step !== null) {
      return guideTangramTutorialStep(step);
    }
    return hintedProgress === progress
      ? findTangramTutorialHint(progress.boardState)
      : null;
  }

  function getMessage(): TutorialMessage {
    if (!lingering) {
      if (guide !== null && guide.message !== null) {
        return guide.message;
      }
      if (step !== null && recallId !== null) {
        return step.offStepMessage;
      }
    }
    return getTutorialMessage(tangramTutorial, shownProgress, {
      entry: finish.entry,
      // 違反の後に受け付けない手が続いたら、前の違反の一言を残さない。
      violationSettled: !lingering && recallId === null,
    });
  }

  function perform(action: TangramAction): void {
    const current = latestProgressRef.current;
    if (current.phase !== "playing") {
      return;
    }
    setFinishedStep(null);
    const next = performTutorialAction(tangramTutorial, current, action);
    if (next === current) {
      offStepIdRef.current += 1;
      setOffStep({ id: offStepIdRef.current, progress: current });
      return;
    }
    const detail = describeTangramOperation(
      tangramTutorialBoard,
      current.boardState.puzzleState,
      action,
    );
    if (detail !== null) {
      operationIdRef.current += 1;
      setOperation({ ...detail, id: operationIdRef.current });
    }
    if (next.stepIndex !== current.stepIndex) {
      setFinishedStep({ progress: next, previous: current });
    }
    latestProgressRef.current = next;
    setProgress(next);
  }

  function restart(): void {
    setOffStep(null);
    setFinishedStep(null);
    setHintedProgress(null);
    setOperation(null);
    setProgress(startTutorial(tangramTutorial));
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

  function renderBoard({
    scene,
    playing: introPlaying,
    onSceneEnd,
  }: TutorialStageBoardIntro) {
    return (
      <div
        className={cn(
          "h-[min(100cqh,36rem)] w-[min(100cqw,28rem)] py-4",
          // 縦に持ったスマホでは、盤面の場所が正方形に近くなる。プレイ画面と同じく、手元が影の下に並ぶ幅にする。
          "[@container(max-aspect-ratio:13/10)]:max-w-[calc(107cqh-2.25rem)]",
        )}
      >
        <TutorialCrossFadeIntroScene
          scene={scene}
          playing={introPlaying}
          onSceneEnd={onSceneEnd}
        >
          {(showsGoal) => (
            <TangramBoard
              board={tangramTutorialBoard}
              puzzleState={
                showsGoal ? goalState : progress.boardState.puzzleState
              }
              operation={showsGoal ? null : operation}
              interactionDisabled={!playing}
              solvedView={solvedViewByProgress[progressByPhase[progress.phase]]}
              handHidden={progress.phase === "completed"}
              renderOverlay={(layout) =>
                showsGoal || guide === null ? null : (
                  <>
                    {guide.target !== null && (
                      <TargetCue
                        layout={layout}
                        target={guide.target}
                        recallId={recallId}
                      />
                    )}
                    {guide.corner !== null && (
                      <CornerCue
                        layout={layout}
                        corner={guide.corner}
                        recallId={recallId}
                      />
                    )}
                    {guide.operation !== null && !holding && (
                      <OperationCue
                        layout={layout}
                        puzzleState={progress.boardState.puzzleState}
                        operation={guide.operation}
                        recallId={recallId}
                      />
                    )}
                  </>
                )
              }
              onHoldingChange={handleHoldingChange}
              onTapPiece={(pieceIndex) => perform({ type: "tap", pieceIndex })}
              onFlipPiece={(pieceIndex) =>
                perform({ type: "flip", pieceIndex })
              }
              onDropPiece={(pieceIndex, center) =>
                perform({ type: "drop", pieceIndex, center })
              }
            />
          )}
        </TutorialCrossFadeIntroScene>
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

  return (
    <TutorialOverlay
      open={open}
      game={tangramGameIdentity}
      intro={tangramTutorial.intro}
      recap={tangramTutorial.rules.map((rule) => rule.label)}
      message={getMessage()}
      phase={progress.phase}
      progress={getTangramTutorialProgressRatio(progress.boardState)}
      progressStepCount={TANGRAM_TUTORIAL_PROGRESS_STEP_COUNT}
      finish={finish}
      renderBoard={renderBoard}
      onIntroEnd={() => setProgress(finishTutorialIntro)}
      onRestart={handleRestart}
      onRequestHint={
        playing && !lingering && step === null && guide === null
          ? () => setHintedProgress(progress)
          : null
      }
      renderHowToPlayDialog={(control) => (
        <TangramHowToPlayDialog {...control} />
      )}
      onClose={handleClose}
    />
  );
}

export const _private = { FINISHED_STEP_HOLD_MS };

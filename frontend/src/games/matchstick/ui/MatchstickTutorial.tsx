import { useCallback, useLayoutEffect, useRef, useState } from "react";

import { PlayAttention } from "@/components/PlayAttention";
import { playGroundTextClassName } from "@/components/play-ground-text";
import { TutorialCrossFadeIntroScene } from "@/components/TutorialCrossFadeIntroScene";
import { TutorialCue } from "@/components/TutorialCue";
import {
  type TutorialFinish,
  TutorialOverlay,
  type TutorialPlayStart,
  type TutorialStageBoardIntro,
} from "@/components/TutorialOverlay";
import type {
  MatchstickOperation,
  MatchstickRefusal,
} from "@/games/matchstick/play/use-matchstick-play";
import {
  getMatchstickPlaceKey,
  type MatchstickPlace,
} from "@/games/matchstick/puzzle/board";
import { countRemainingMatchstickMoves } from "@/games/matchstick/puzzle/moves";
import {
  findMatchstickTutorialHint,
  getMatchstickFreePlayMessage,
  MATCHSTICK_TUTORIAL_PROGRESS_STEP_COUNT,
  type MatchstickTutorialAction,
  type MatchstickTutorialBoardState,
  type MatchstickTutorialRuleId,
  matchstickTutorial,
  matchstickTutorialPuzzle,
} from "@/games/matchstick/tutorial/tutorial";
import { MatchstickClearAnimation } from "@/games/matchstick/ui/board/clear/MatchstickClearAnimation";
import { MatchstickBoard } from "@/games/matchstick/ui/board/MatchstickBoard";
import { MatchstickHowToPlayDialog } from "@/games/matchstick/ui/MatchstickHowToPlayDialog";
import { matchstickGameIdentity } from "@/games/matchstick/ui/matchstick-game-identity";
import { useMatchstickSoundEffects } from "@/games/matchstick/ui/use-matchstick-sound-effects";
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
import { cn } from "@/lib/utils";

type MatchstickTutorialProgress = TutorialProgress<
  MatchstickTutorialRuleId,
  MatchstickTutorialBoardState
>;

type MatchstickTutorialProps = {
  open: boolean;
  playStart?: TutorialPlayStart;
  initialProgress?: MatchstickTutorialProgress;
  onClose: () => void;
};

const soundProgressByPhase = {
  intro: "playing",
  playing: "playing",
  solved: "clearing",
  completed: "result",
} as const satisfies Record<TutorialPhase, GameProgress>;

const goalBoardState = matchstickTutorial.goal();

export function MatchstickTutorial({
  open,
  playStart,
  initialProgress,
  onClose,
}: MatchstickTutorialProps) {
  const [progress, setProgress] = useState<MatchstickTutorialProgress>(
    () => initialProgress ?? startTutorial(matchstickTutorial),
  );
  // 引っ張る1つの動きの中で棒を持つ操作と置く操作が続くので、描いた進み具合ではなく最新の進み具合から進める。
  const latestProgressRef = useRef(progress);
  useLayoutEffect(() => {
    latestProgressRef.current = progress;
  }, [progress]);
  const [hintRequestedProgress, setHintRequestedProgress] =
    useState<MatchstickTutorialProgress | null>(null);
  const [recall, setRecall] = useState<{
    progress: MatchstickTutorialProgress;
    id: number;
  } | null>(null);
  const recallIdRef = useRef(0);
  const [operation, setOperation] = useState<MatchstickOperation | null>(null);
  const [refusal, setRefusal] = useState<MatchstickRefusal | null>(null);
  const feedbackIdRef = useRef(0);

  useMatchstickSoundEffects(
    operation,
    refusal,
    soundProgressByPhase[progress.phase],
  );

  const { boardState } = progress;
  const { step } = getTutorialSituation(matchstickTutorial, progress);
  const playing = progress.phase === "playing";
  const hintRequestable = playing && step === null;
  const hint =
    hintRequestable && hintRequestedProgress === progress
      ? findMatchstickTutorialHint(boardState)
      : null;
  const cuedPlace: MatchstickPlace | null = playing
    ? (step?.target ?? hint?.target ?? null)
    : null;

  const freePlayMessage =
    hintRequestable && !progress.violated
      ? getMatchstickFreePlayMessage(boardState)
      : null;

  const handleClearAnimationComplete = useCallback(() => {
    setProgress(completeTutorial);
  }, []);

  function perform(action: MatchstickTutorialAction): void {
    const current = latestProgressRef.current;
    const next = performTutorialAction(matchstickTutorial, current, action);
    if (next === current) {
      if (getTutorialSituation(matchstickTutorial, current).step !== null) {
        recallIdRef.current += 1;
        setRecall({ progress: current, id: recallIdRef.current });
      }
      return;
    }
    if (action.kind === "lift" && next.violated) {
      feedbackIdRef.current += 1;
      setRefusal({ id: feedbackIdRef.current, stick: action.stick });
    }
    if (
      action.kind === "move" &&
      next.boardState.board !== current.boardState.board
    ) {
      feedbackIdRef.current += 1;
      setOperation({
        id: feedbackIdRef.current,
        stick: action.stick,
        destination: action.destination,
      });
    }
    latestProgressRef.current = next;
    setProgress(next);
  }

  function reset(): void {
    setHintRequestedProgress(null);
    setRecall(null);
    setOperation(null);
    setRefusal(null);
    setProgress(startTutorial(matchstickTutorial));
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
      <div className="w-full max-w-120 px-2 py-8">
        <MatchstickClearAnimation
          active={progress.phase === "solved"}
          onComplete={handleClearAnimationComplete}
        >
          <TutorialCrossFadeIntroScene
            scene={scene}
            playing={introPlaying}
            onSceneEnd={onSceneEnd}
          >
            {(showsGoal) => {
              const shown = showsGoal ? goalBoardState : boardState;
              return (
                <>
                  <p
                    className={cn(
                      "mb-4 text-center",
                      playGroundTextClassName,
                      showsGoal && "invisible",
                    )}
                  >
                    あと
                    <PlayAttention attentionId={refusal?.id}>
                      {`${countRemainingMatchstickMoves(matchstickTutorialPuzzle, shown.board)}本`}
                    </PlayAttention>
                  </p>
                  <MatchstickBoard
                    puzzle={matchstickTutorialPuzzle}
                    board={shown.board}
                    liftedStick={shown.liftedStick}
                    refusal={showsGoal ? null : refusal}
                    interactionDisabled={showsGoal || !playing}
                    placeOverlays={
                      showsGoal || cuedPlace === null
                        ? undefined
                        : new Map([
                            [
                              getMatchstickPlaceKey(cuedPlace),
                              <TutorialCue
                                key="cue"
                                kind="pointer"
                                recallId={
                                  recall?.progress === progress
                                    ? recall.id
                                    : null
                                }
                                ground="light"
                              />,
                            ],
                          ])
                    }
                    onLiftStick={(stick) => perform({ kind: "lift", stick })}
                    onReleaseStick={() => perform({ kind: "release" })}
                    onMoveStick={(stick, destination) =>
                      perform({ kind: "move", stick, destination })
                    }
                  />
                </>
              );
            }}
          </TutorialCrossFadeIntroScene>
        </MatchstickClearAnimation>
      </div>
    );
  }

  return (
    <TutorialOverlay
      open={open}
      game={matchstickGameIdentity}
      intro={matchstickTutorial.intro}
      recap={matchstickTutorial.rules.map((rule) => rule.label)}
      message={
        hint?.message ??
        freePlayMessage ??
        getTutorialMessage(matchstickTutorial, progress, {
          entry: finish.entry,
          violationSettled: true,
        })
      }
      phase={progress.phase}
      progress={
        progress.phase === "solved" || progress.phase === "completed"
          ? 1
          : progress.stepIndex / MATCHSTICK_TUTORIAL_PROGRESS_STEP_COUNT
      }
      progressStepCount={MATCHSTICK_TUTORIAL_PROGRESS_STEP_COUNT}
      finish={finish}
      renderBoard={renderBoard}
      onIntroEnd={() => setProgress(finishTutorialIntro)}
      onRestart={handleRestart}
      renderHowToPlayDialog={(control) => (
        <MatchstickHowToPlayDialog {...control} />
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

import { useCallback, useRef, useState } from "react";

import { TutorialCrossFadeIntroScene } from "@/components/TutorialCrossFadeIntroScene";
import { TutorialCue } from "@/components/TutorialCue";
import {
  type TutorialFinish,
  TutorialOverlay,
  type TutorialPlayStart,
  type TutorialStageBoardIntro,
} from "@/components/TutorialOverlay";
import {
  createNumberPyramidInputOperation,
  type NumberPyramidOperation,
} from "@/games/number-pyramid/play/use-number-pyramid-play";
import {
  findNumberPyramidSessionViolations,
  getNumberPyramidSessionBoard,
  listNumberPyramidSessionInputDigits,
  listNumberPyramidSessionSumCells,
  type NumberPyramidSession,
} from "@/games/number-pyramid/session/session";
import {
  NUMBER_PYRAMID_TUTORIAL_PROGRESS_STEP_COUNT,
  type NumberPyramidTutorialAction,
  type NumberPyramidTutorialRuleId,
  numberPyramidTutorial,
} from "@/games/number-pyramid/tutorial/tutorial";
import { NumberPyramidClearAnimation } from "@/games/number-pyramid/ui/board/clear/NumberPyramidClearAnimation";
import { NumberPyramidBoard } from "@/games/number-pyramid/ui/board/NumberPyramidBoard";
import { NumberPyramidDigitPad } from "@/games/number-pyramid/ui/NumberPyramidDigitPad";
import { NumberPyramidHowToPlayDialog } from "@/games/number-pyramid/ui/NumberPyramidHowToPlayDialog";
import { numberPyramidGameIdentity } from "@/games/number-pyramid/ui/number-pyramid-game-identity";
import { useNumberPyramidSoundEffects } from "@/games/number-pyramid/ui/use-number-pyramid-sound-effects";
import type { GameProgress } from "@/games/play";
import {
  completeTutorial,
  finishTutorialIntro,
  getCurrentTutorialStep,
  getTutorialMessage,
  performTutorialAction,
  startTutorial,
  type TutorialPhase,
  type TutorialProgress,
} from "@/games/tutorial";

type NumberPyramidTutorialProgress = TutorialProgress<
  NumberPyramidTutorialRuleId,
  NumberPyramidSession
>;

type NumberPyramidTutorialProps = {
  open: boolean;
  playStart?: TutorialPlayStart;
  initialProgress?: NumberPyramidTutorialProgress;
  onClose: () => void;
};

const soundProgressByPhase = {
  intro: "playing",
  playing: "playing",
  solved: "clearing",
  completed: "result",
} as const satisfies Record<TutorialPhase, GameProgress>;

const goalSession = numberPyramidTutorial.goal();

const pointerCue = (
  // 隣り合うマスとキーへ印がはみ出さないよう、縁から離す。
  <span
    aria-hidden="true"
    className="pointer-events-none absolute inset-0.5"
    data-pyramid-cue=""
  >
    <TutorialCue
      kind="pointer"
      placement="center"
      recallId={null}
      ground="light"
    />
  </span>
);

export function NumberPyramidTutorial({
  open,
  playStart,
  initialProgress,
  onClose,
}: NumberPyramidTutorialProps) {
  const [{ progress, operation }, setPlay] = useState<{
    progress: NumberPyramidTutorialProgress;
    operation: NumberPyramidOperation | null;
  }>(() => ({
    progress: initialProgress ?? startTutorial(numberPyramidTutorial),
    operation: null,
  }));
  // 開き直しても同じ操作とみなされないよう、もう一度始めても数え直さない。
  const nextOperationIdRef = useRef(0);

  const playing = progress.phase === "playing";
  const session = progress.boardState;
  useNumberPyramidSoundEffects(
    operation,
    soundProgressByPhase[progress.phase],
    session.problem.clues.baseSize,
  );
  const guidedStep = playing
    ? getCurrentTutorialStep(numberPyramidTutorial, progress)
    : null;
  const cellSelected = guidedStep?.cellIndex === session.selectedCellIndex;
  const cuedCellIndex =
    guidedStep !== null && !cellSelected ? guidedStep.cellIndex : null;
  const cuedDigit =
    guidedStep !== null && cellSelected ? guidedStep.digit : null;

  function perform(action: NumberPyramidTutorialAction): void {
    const operationId = nextOperationIdRef.current++;
    setPlay((current) => {
      const next = performTutorialAction(
        numberPyramidTutorial,
        current.progress,
        action,
      );
      return {
        progress: next,
        operation:
          createNumberPyramidInputOperation(
            operationId,
            current.progress.boardState,
            next.boardState,
            "value",
          ) ?? current.operation,
      };
    });
  }

  const updateProgress = useCallback(
    (
      update: (
        progress: NumberPyramidTutorialProgress,
      ) => NumberPyramidTutorialProgress,
    ) => {
      setPlay((current) => ({
        ...current,
        progress: update(current.progress),
      }));
    },
    [],
  );

  const handleClearAnimationComplete = useCallback(() => {
    updateProgress(completeTutorial);
  }, [updateProgress]);

  function reset(): void {
    setPlay({
      progress: startTutorial(numberPyramidTutorial),
      operation: null,
    });
  }

  function handleRestart(): void {
    reset();
    updateProgress(finishTutorialIntro);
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
      // 下の数字のキーの高さ（すき間と合わせて 7.5rem）を除いた残りに、盤面を収める。
      <div className="flex w-[min(100cqw,100cqh-7.5rem,28rem)] flex-col gap-4 p-2">
        <NumberPyramidClearAnimation
          active={progress.phase === "solved"}
          baseSize={session.problem.clues.baseSize}
          fillsSums={operation?.fillsSums ?? false}
          onComplete={handleClearAnimationComplete}
        >
          <TutorialCrossFadeIntroScene
            scene={scene}
            playing={introPlaying}
            onSceneEnd={onSceneEnd}
          >
            {(showsGoal) => {
              const shown = showsGoal ? goalSession : session;
              return (
                <NumberPyramidBoard
                  clues={shown.problem.clues}
                  board={getNumberPyramidSessionBoard(shown)}
                  memos={shown.puzzleState.memos}
                  sumCellIndices={listNumberPyramidSessionSumCells(shown)}
                  selectedCellIndex={shown.selectedCellIndex}
                  violations={findNumberPyramidSessionViolations(shown)}
                  interactionDisabled={showsGoal || !playing}
                  renderCellOverlay={(cellIndex) =>
                    !showsGoal && cellIndex === cuedCellIndex
                      ? pointerCue
                      : null
                  }
                  onSelectCell={(cellIndex) =>
                    perform({ type: "select", cellIndex })
                  }
                />
              );
            }}
          </TutorialCrossFadeIntroScene>
        </NumberPyramidClearAnimation>
        <NumberPyramidDigitPad
          inputDigits={listNumberPyramidSessionInputDigits(session, "value")}
          pickedDigits={[]}
          disabled={!playing}
          renderDigitOverlay={(digit) =>
            digit === cuedDigit ? pointerCue : null
          }
          onInputDigit={(digit) => perform({ type: "input", digit })}
        />
      </div>
    );
  }

  return (
    <TutorialOverlay
      open={open}
      game={numberPyramidGameIdentity}
      intro={numberPyramidTutorial.intro}
      recap={numberPyramidTutorial.rules.map((rule) => rule.label)}
      message={getTutorialMessage(numberPyramidTutorial, progress, {
        entry: finish.entry,
        violationSettled: true,
      })}
      phase={progress.phase}
      progress={
        progress.phase === "solved" || progress.phase === "completed"
          ? 1
          : progress.stepIndex / NUMBER_PYRAMID_TUTORIAL_PROGRESS_STEP_COUNT
      }
      progressStepCount={NUMBER_PYRAMID_TUTORIAL_PROGRESS_STEP_COUNT}
      finish={finish}
      renderBoard={renderBoard}
      onIntroEnd={() => updateProgress(finishTutorialIntro)}
      onRestart={handleRestart}
      renderHowToPlayDialog={(control) => (
        <NumberPyramidHowToPlayDialog {...control} />
      )}
      onClose={handleClose}
    />
  );
}

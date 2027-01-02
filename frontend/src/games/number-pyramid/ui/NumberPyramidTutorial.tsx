import {
  type ReactNode,
  useCallback,
  useEffect,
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
import { TutorialSpotlight } from "@/components/TutorialSpotlight";
import {
  createNumberPyramidInputOperation,
  type NumberPyramidOperation,
} from "@/games/number-pyramid/play/use-number-pyramid-play";
import { listNumberPyramidViolatingCells } from "@/games/number-pyramid/puzzle/rules";
import {
  findNumberPyramidSessionViolations,
  getNumberPyramidSessionBoard,
  listNumberPyramidSessionInputDigits,
  listNumberPyramidSessionSumCells,
  type NumberPyramidSession,
} from "@/games/number-pyramid/session/session";
import {
  describeNumberPyramidTutorialStep,
  findNumberPyramidTutorialFixCell,
  findNumberPyramidTutorialHint,
  getNumberPyramidTutorialCuedDigit,
  getNumberPyramidTutorialProgressRatio,
  listNumberPyramidTutorialFocusCells,
  NUMBER_PYRAMID_TUTORIAL_PROGRESS_STEP_COUNT,
  type NumberPyramidTutorialAction,
  type NumberPyramidTutorialRuleId,
  type NumberPyramidTutorialStep,
  numberPyramidTutorial,
} from "@/games/number-pyramid/tutorial/tutorial";
import { NumberPyramidClearAnimation } from "@/games/number-pyramid/ui/board/clear/NumberPyramidClearAnimation";
import { NumberPyramidBoard } from "@/games/number-pyramid/ui/board/NumberPyramidBoard";
import { getNumberPyramidFillDurationMs } from "@/games/number-pyramid/ui/board/sum-fill-animation";
import { NumberPyramidDigitPad } from "@/games/number-pyramid/ui/NumberPyramidDigitPad";
import { NumberPyramidHowToPlayDialog } from "@/games/number-pyramid/ui/NumberPyramidHowToPlayDialog";
import { numberPyramidGameIdentity } from "@/games/number-pyramid/ui/number-pyramid-game-identity";
import { listNumberPyramidPickedDigits } from "@/games/number-pyramid/ui/picked-digits";
import { useNumberPyramidSoundEffects } from "@/games/number-pyramid/ui/use-number-pyramid-sound-effects";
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

/** 終えた手順と、終えた直後の進み具合。 */
type FinishedStep = {
  step: NumberPyramidTutorialStep;
  progress: NumberPyramidTutorialProgress;
};

type NumberPyramidTutorialRecall = {
  id: number;
  progress: NumberPyramidTutorialProgress;
};

/** 入れた数を読み取れるよう、次の一言と印へ替えるまでに置く間。 */
const NEXT_STEP_CUE_DELAY_MS = 900;

const soundProgressByPhase = {
  intro: "playing",
  playing: "playing",
  solved: "clearing",
  completed: "result",
} as const satisfies Record<TutorialPhase, GameProgress>;

const goalSession = numberPyramidTutorial.goal();

function renderCue(cue: ReactNode): ReactNode {
  return (
    // 隣り合うマスとキーへ印がはみ出さないよう、縁から離す。
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-0.5"
      data-pyramid-cue=""
    >
      {cue}
    </span>
  );
}

function renderPointerCue(recallId: number | null): ReactNode {
  return renderCue(
    <TutorialCue
      kind="pointer"
      placement="center"
      recallId={recallId}
      ground="light"
    />,
  );
}

function renderMarkCue(recallId: number | null): ReactNode {
  return renderCue(
    <TutorialCue kind="mark" recallId={recallId} ground="light" />,
  );
}

export function NumberPyramidTutorial({
  open,
  playStart,
  initialProgress,
  onClose,
}: NumberPyramidTutorialProps) {
  const [progress, setProgress] = useState<NumberPyramidTutorialProgress>(
    () => initialProgress ?? startTutorial(numberPyramidTutorial),
  );
  const [operation, setOperation] = useState<NumberPyramidOperation | null>(
    null,
  );
  // 開き直しても同じ操作とみなされないよう、もう一度始めても数え直さない。
  const nextOperationIdRef = useRef(0);
  const [settledOperation, setSettledOperation] =
    useState<NumberPyramidOperation | null>(null);
  const [finishedStep, setFinishedStep] = useState<FinishedStep | null>(null);
  const [lingerEndedProgress, setLingerEndedProgress] =
    useState<NumberPyramidTutorialProgress | null>(null);
  const [recall, setRecall] = useState<NumberPyramidTutorialRecall | null>(
    null,
  );
  const [hintRequestedState, setHintRequestedState] = useState<
    NumberPyramidSession["puzzleState"] | null
  >(null);

  const playing = progress.phase === "playing";
  const session = progress.boardState;
  const { baseSize } = session.problem.clues;
  const situation = getTutorialSituation(numberPyramidTutorial, progress);
  const { step } = situation;
  const guiding = playing && step !== null;
  const recallId = recall?.progress === progress ? recall.id : null;
  const justFinishedStep =
    playing && finishedStep?.progress === progress ? finishedStep.step : null;
  const lingeringStep =
    lingerEndedProgress === progress ? null : justFinishedStep;
  // 足し算で埋まる数が上まで届く前に、合わないと言わない。
  const fillSettled =
    operation === null ||
    !operation.fillsSums ||
    settledOperation === operation;
  const violationShown = playing && progress.violated && fillSettled;
  const hintRequestable = playing && !guiding && !progress.violated;
  // マスを選んだだけでは消さず、数が変わったら消す。
  const hint =
    hintRequestable &&
    lingeringStep === null &&
    hintRequestedState === session.puzzleState
      ? findNumberPyramidTutorialHint(session)
      : null;
  const fixCell = violationShown
    ? findNumberPyramidTutorialFixCell(session)
    : null;
  const focusCells = getFocusCells();

  useNumberPyramidSoundEffects(
    operation,
    soundProgressByPhase[progress.phase],
    baseSize,
  );

  useEffect(() => {
    if (!open || lingeringStep === null) {
      return;
    }
    const timer = window.setTimeout(
      () => setLingerEndedProgress(progress),
      NEXT_STEP_CUE_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [open, progress, lingeringStep]);

  useEffect(() => {
    if (!open || fillSettled) {
      return;
    }
    const timer = window.setTimeout(
      () => setSettledOperation(operation),
      getNumberPyramidFillDurationMs(baseSize),
    );
    return () => window.clearTimeout(timer);
  }, [open, operation, fillSettled, baseSize]);

  function getFocusCells(): readonly number[] {
    if (!playing) {
      return [];
    }
    if (lingeringStep !== null) {
      return lingeringStep.selectedFocusCellIndices;
    }
    if (guiding) {
      return listNumberPyramidTutorialFocusCells(situation, session);
    }
    return violationShown
      ? [
          ...listNumberPyramidViolatingCells(
            findNumberPyramidSessionViolations(session),
          ),
          ...(fixCell === null ? [] : [fixCell]),
        ]
      : (hint?.focusCellIndices ?? []);
  }

  function getMarkedCell(): number | null {
    if (!playing || lingeringStep !== null) {
      return null;
    }
    if (step !== null) {
      // 選んだ後は数字を押すので、ほかの所を押して見失ったときだけ、選んだマスを指し直す。
      return session.selectedCellIndex !== step.cellIndex ||
        (recallId !== null && !step.guidesDigits)
        ? step.cellIndex
        : null;
    }
    return fixCell ?? hint?.cellIndex ?? null;
  }
  const markedCell = getMarkedCell();
  const cuedDigit =
    guiding && lingeringStep === null
      ? getNumberPyramidTutorialCuedDigit(situation, session)
      : null;

  function renderCellCue(cellIndex: number): ReactNode {
    if (cellIndex === markedCell) {
      return step?.guidesDigits
        ? renderPointerCue(recallId)
        : renderMarkCue(recallId);
    }
    return justFinishedStep?.cellIndex === cellIndex
      ? renderCue(
          <TutorialCue
            kind="acknowledgement"
            id={progress.stepIndex}
            ground="light"
          />,
        )
      : null;
  }

  function perform(action: NumberPyramidTutorialAction): void {
    if (!playing) {
      return;
    }
    const next = performTutorialAction(numberPyramidTutorial, progress, action);
    if (next === progress) {
      if (guiding) {
        setRecall((current) => ({ id: (current?.id ?? 0) + 1, progress }));
      }
      return;
    }
    if (step !== null && next.stepIndex !== progress.stepIndex) {
      setFinishedStep({ step, progress: next });
    }
    setProgress(next);
    setOperation(
      createNumberPyramidInputOperation(
        nextOperationIdRef.current++,
        session,
        next.boardState,
        "value",
      ) ?? operation,
    );
  }

  const handleClearAnimationComplete = useCallback(() => {
    setProgress(completeTutorial);
  }, []);

  function reset(): void {
    setProgress(startTutorial(numberPyramidTutorial));
    setOperation(null);
    setSettledOperation(null);
    setFinishedStep(null);
    setLingerEndedProgress(null);
    setRecall(null);
    setHintRequestedState(null);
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

  function getGuideMessage(): TutorialMessage | null {
    if (!playing) {
      return null;
    }
    return lingeringStep === null
      ? (describeNumberPyramidTutorialStep(situation, session) ??
          hint?.message ??
          null)
      : (lingeringStep.selectedMessage ?? lingeringStep.message);
  }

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
          baseSize={baseSize}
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
                  spotlighting={!showsGoal && focusCells.length > 0}
                  renderCellOverlay={(cellIndex) =>
                    showsGoal ? null : (
                      <>
                        <TutorialSpotlight
                          active={focusCells.includes(cellIndex)}
                          className="inset-0"
                        />
                        {renderCellCue(cellIndex)}
                      </>
                    )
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
          pickedDigits={listNumberPyramidPickedDigits({
            board: getNumberPyramidSessionBoard(session),
            memos: session.puzzleState.memos,
            inputMode: "value",
            selectedCellIndex: session.selectedCellIndex,
          })}
          disabled={!playing}
          renderDigitOverlay={(digit) =>
            digit === cuedDigit ? renderPointerCue(recallId) : null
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
      message={
        getGuideMessage() ??
        getTutorialMessage(numberPyramidTutorial, progress, {
          entry: finish.entry,
          violationSettled: fillSettled,
        })
      }
      phase={progress.phase}
      spotlighting={focusCells.length > 0}
      progress={
        progress.phase === "solved" || progress.phase === "completed"
          ? 1
          : getNumberPyramidTutorialProgressRatio(situation, session)
      }
      progressStepCount={NUMBER_PYRAMID_TUTORIAL_PROGRESS_STEP_COUNT}
      finish={finish}
      renderBoard={renderBoard}
      onIntroEnd={() => setProgress(finishTutorialIntro)}
      onRestart={handleRestart}
      renderHowToPlayDialog={(control) => (
        <NumberPyramidHowToPlayDialog {...control} />
      )}
      onRequestHint={
        hintRequestable && lingeringStep === null && hint === null
          ? () => setHintRequestedState(session.puzzleState)
          : null
      }
      onClose={handleClose}
    />
  );
}

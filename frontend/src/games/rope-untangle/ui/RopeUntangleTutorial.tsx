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
import { getFittedBoardStyle } from "@/games/fitted-board-style";
import type { RopeUntangleBlockNotice } from "@/games/rope-untangle/play/use-rope-untangle-play";
import type { RopeUntangleRopes } from "@/games/rope-untangle/puzzle/board";
import {
  ROPE_UNTANGLE_BOARD_HEIGHT,
  ROPE_UNTANGLE_BOARD_WIDTH,
} from "@/games/rope-untangle/puzzle/board-geometry";
import { findRopeEndBlock } from "@/games/rope-untangle/puzzle/rules";
import {
  findRopeUntangleTutorialHint,
  ROPE_UNTANGLE_TUTORIAL_PROGRESS_STEP_COUNT,
  type RopeUntangleTutorialAction,
  type RopeUntangleTutorialBoardState,
  type RopeUntangleTutorialMove,
  type RopeUntangleTutorialRuleId,
  ropeUntangleTutorial,
  ropeUntangleTutorialBoard,
  ropeUntangleTutorialHintMessage,
} from "@/games/rope-untangle/tutorial/tutorial";
import { RopeUntangleBoard } from "@/games/rope-untangle/ui/board/RopeUntangleBoard";
import { RopeUntangleHowToPlayDialog } from "@/games/rope-untangle/ui/RopeUntangleHowToPlayDialog";
import { ropeUntangleGameIdentity } from "@/games/rope-untangle/ui/rope-untangle-game-identity";
import {
  completeTutorial,
  finishTutorialIntro,
  getTutorialMessage,
  getTutorialSituation,
  performTutorialAction,
  startTutorial,
  type TutorialProgress,
} from "@/games/tutorial";

type RopeUntangleTutorialProgress = TutorialProgress<
  RopeUntangleTutorialRuleId,
  RopeUntangleTutorialBoardState
>;

type RopeUntangleTutorialProps = {
  open: boolean;
  playStart?: TutorialPlayStart;
  initialProgress?: RopeUntangleTutorialProgress;
  onClose: () => void;
};

/** 赤くなったロープか、ほどけたロープを見届けてから、次の一言と印へ替える。 */
const NEXT_STEP_DELAY_MS = 900;

const boardBoxStyle = getFittedBoardStyle(
  { width: ROPE_UNTANGLE_BOARD_WIDTH, height: ROPE_UNTANGLE_BOARD_HEIGHT },
  { maxWidth: "24rem" },
);

const goalBoardState = ropeUntangleTutorial.goal();

/** 端を選ぶまでは端を、選んだ後は行き先の穴を指す。 */
function createMoveCues(
  { fromHole, toHole }: RopeUntangleTutorialMove,
  selectedHole: number | null,
  recallId: number | null,
): ReadonlyMap<number, ReactNode> {
  const pointedHole = selectedHole === fromHole ? toHole : fromHole;
  return new Map(
    [fromHole, toHole].map((hole) => [
      hole,
      hole === pointedHole ? (
        <TutorialCue
          key="tutorial"
          kind="pointer"
          placement="center"
          recallId={recallId}
          ground="light"
        />
      ) : (
        <TutorialCue
          key="tutorial"
          kind="mark"
          recallId={recallId}
          ground="light"
        />
      ),
    ]),
  );
}

export function RopeUntangleTutorial({
  open,
  playStart,
  initialProgress,
  onClose,
}: RopeUntangleTutorialProps) {
  const [progress, setProgress] = useState<RopeUntangleTutorialProgress>(
    () => initialProgress ?? startTutorial(ropeUntangleTutorial),
  );
  // 続けて触れた操作は、前の操作を描く前の関数で知らされることがあるので、最新の進み具合から進める。
  const latestProgressRef = useRef(progress);
  useLayoutEffect(() => {
    latestProgressRef.current = progress;
  }, [progress]);
  const [finishedStep, setFinishedStep] = useState<{
    stepIndex: number;
    previous: RopeUntangleTutorialProgress;
  } | null>(null);
  const [requestedHint, setRequestedHint] = useState<{
    ropes: RopeUntangleRopes;
    move: RopeUntangleTutorialMove | null;
  } | null>(null);
  const [recall, setRecall] = useState<{
    stepIndex: number;
    id: number;
  } | null>(null);
  const [blockNotice, setBlockNotice] =
    useState<RopeUntangleBlockNotice | null>(null);
  // もう一度始めても、前と同じ知らせとみなされないよう、数え直さない。
  const nextIdRef = useRef(0);

  const { boardState, stepIndex } = progress;
  const playing = progress.phase === "playing";
  const { step } = getTutorialSituation(ropeUntangleTutorial, progress);
  const lingering = playing && finishedStep?.stepIndex === stepIndex;
  const hintRequestable = playing && step === null && !lingering;
  const hint =
    hintRequestable && requestedHint?.ropes === boardState.ropes
      ? requestedHint.move
      : null;

  useEffect(() => {
    if (!open || finishedStep === null) {
      return;
    }
    const timer = window.setTimeout(
      () => setFinishedStep(null),
      NEXT_STEP_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [open, finishedStep]);

  const handleClearAnimationComplete = useCallback(() => {
    setProgress(completeTutorial);
  }, []);

  function perform(action: RopeUntangleTutorialAction): void {
    const current = latestProgressRef.current;
    const next = performTutorialAction(ropeUntangleTutorial, current, action);
    latestProgressRef.current = next;
    if (next === current) {
      nextIdRef.current += 1;
      setRecall({ stepIndex: current.stepIndex, id: nextIdRef.current });
      return;
    }
    if (next.stepIndex !== current.stepIndex) {
      setFinishedStep({ stepIndex: next.stepIndex, previous: current });
    }
    setProgress(next);
  }

  function handlePressHole(hole: number): void {
    const block = findRopeEndBlock(
      ropeUntangleTutorialBoard,
      latestProgressRef.current.boardState.ropes,
      hole,
    );
    nextIdRef.current += 1;
    setBlockNotice(
      block === null ? null : { id: nextIdRef.current, hole, block },
    );
    perform({ type: "press", hole });
  }

  function handleDropEnd(fromHole: number, toHole: number | null): void {
    setBlockNotice(null);
    perform({ type: "drop", fromHole, toHole });
  }

  function handleReleaseSelection(): void {
    perform({ type: "release" });
  }

  function reset(): void {
    setFinishedStep(null);
    setRequestedHint(null);
    setRecall(null);
    setBlockNotice(null);
    setProgress(startTutorial(ropeUntangleTutorial));
  }

  function handleRestart(): void {
    reset();
    setProgress(finishTutorialIntro);
  }

  function handleClose(): void {
    reset();
    onClose();
  }

  function listCues(): ReadonlyMap<number, ReactNode> | undefined {
    const recallId = recall?.stepIndex === stepIndex ? recall.id : null;
    if (hint !== null) {
      return createMoveCues(hint, boardState.selectedHole, null);
    }
    if (!playing || lingering || step === null) {
      return undefined;
    }
    return step.task === "move"
      ? createMoveCues(step.move, boardState.selectedHole, recallId)
      : new Map([
          [
            step.hole,
            <TutorialCue
              key="tutorial"
              kind="pointer"
              placement="center"
              recallId={recallId}
              ground="light"
            />,
          ],
        ]);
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
      <div style={boardBoxStyle}>
        <TutorialCrossFadeIntroScene
          scene={scene}
          playing={introPlaying}
          onSceneEnd={onSceneEnd}
        >
          {(showsGoal) => (
            <RopeUntangleBoard
              // ゴールの盤から始めの盤へは、ロープを動かさずに替える。
              key={showsGoal ? "goal" : "start"}
              board={ropeUntangleTutorialBoard}
              ropes={(showsGoal ? goalBoardState : boardState).ropes}
              selectedHole={showsGoal ? null : boardState.selectedHole}
              blockNotice={showsGoal ? null : blockNotice}
              interactionDisabled={showsGoal || !playing}
              clearing={!showsGoal && progress.phase === "solved"}
              holeOverlays={showsGoal ? undefined : listCues()}
              onPressHole={handlePressHole}
              onDropEnd={handleDropEnd}
              onReleaseSelection={handleReleaseSelection}
              onClearAnimationComplete={handleClearAnimationComplete}
            />
          )}
        </TutorialCrossFadeIntroScene>
      </div>
    );
  }

  const message =
    hint === null
      ? getTutorialMessage(
          ropeUntangleTutorial,
          lingering ? finishedStep.previous : progress,
          { entry: finish.entry, violationSettled: true },
        )
      : ropeUntangleTutorialHintMessage;

  return (
    <TutorialOverlay
      open={open}
      game={ropeUntangleGameIdentity}
      intro={ropeUntangleTutorial.intro}
      recap={ropeUntangleTutorial.rules.map((rule) => rule.label)}
      message={message}
      phase={progress.phase}
      progress={
        progress.phase === "solved" || progress.phase === "completed"
          ? 1
          : stepIndex / ROPE_UNTANGLE_TUTORIAL_PROGRESS_STEP_COUNT
      }
      progressStepCount={ROPE_UNTANGLE_TUTORIAL_PROGRESS_STEP_COUNT}
      finish={finish}
      renderBoard={renderBoard}
      onIntroEnd={() => setProgress(finishTutorialIntro)}
      onRestart={handleRestart}
      renderHowToPlayDialog={(control) => (
        <RopeUntangleHowToPlayDialog {...control} />
      )}
      onRequestHint={
        hintRequestable && hint === null
          ? () =>
              setRequestedHint({
                ropes: boardState.ropes,
                move: findRopeUntangleTutorialHint(boardState),
              })
          : null
      }
      onClose={handleClose}
    />
  );
}

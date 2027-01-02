import {
  type ReactNode,
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { TutorialCrossFadeIntroScene } from "@/components/TutorialCrossFadeIntroScene";
import {
  TutorialCue,
  type TutorialCueTraceOffset,
} from "@/components/TutorialCue";
import {
  type TutorialFinish,
  TutorialOverlay,
  type TutorialPlayStart,
  type TutorialStageBoardIntro,
} from "@/components/TutorialOverlay";
import { getFittedBoardStyle } from "@/games/fitted-board-style";
import type { GameProgress } from "@/games/play";
import type { RopeUntanglePlayNotice } from "@/games/rope-untangle/play/board-play-state";
import type { RopeUntangleRopes } from "@/games/rope-untangle/puzzle/board";
import {
  getHolePoints,
  ROPE_UNTANGLE_BOARD_HEIGHT,
  ROPE_UNTANGLE_BOARD_WIDTH,
} from "@/games/rope-untangle/puzzle/board-geometry";
import {
  findRopeUntangleTutorialHint,
  findRopeUntangleTutorialStuckHole,
  listRopeUntangleTutorialCandidateHoles,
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
import { useRopeUntangleSoundEffects } from "@/games/rope-untangle/ui/use-rope-untangle-sound-effects";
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

/** 動かす端か行き先を自分で選ぶ手順で、手が止まったとみなすまでの時間。 */
const STUCK_DELAY_MS = 4_000;

const boardBoxStyle = getFittedBoardStyle(
  { width: ROPE_UNTANGLE_BOARD_WIDTH, height: ROPE_UNTANGLE_BOARD_HEIGHT },
  { maxWidth: "24rem" },
);

const holePoints = getHolePoints(ropeUntangleTutorialBoard.holeCount);

const goalBoardState = ropeUntangleTutorial.goal();

const soundProgressByPhase = {
  intro: "playing",
  playing: "playing",
  solved: "clearing",
  completed: "result",
} as const satisfies Record<TutorialPhase, GameProgress>;

/** 穴から穴までの長さ。盤の幅を `100cqw` とする。 */
function getTraceOffset({
  fromHole,
  toHole,
}: RopeUntangleTutorialMove): TutorialCueTraceOffset {
  const from = holePoints[fromHole]!;
  const to = holePoints[toHole]!;
  const toLength = (distance: number) =>
    `${(distance / ROPE_UNTANGLE_BOARD_WIDTH) * 100}cqw`;
  return { x: toLength(to.x - from.x), y: toLength(to.y - from.y) };
}

function renderMark(recallId: number | null): ReactNode {
  return (
    <TutorialCue
      key="tutorial"
      kind="mark"
      recallId={recallId}
      ground="light"
    />
  );
}

function renderPointer(
  recallId: number | null,
  traceTo?: TutorialCueTraceOffset,
): ReactNode {
  return (
    <TutorialCue
      key="tutorial"
      kind="pointer"
      placement="center"
      recallId={recallId}
      ground="light"
      {...(traceTo && { traceTo })}
    />
  );
}

/** 端を選ぶまでは、端を行き先の穴まで運ぶしぐさを見せ、選んだ後は行き先の穴を指す。 */
function createMoveCues(
  move: RopeUntangleTutorialMove,
  selectedHole: number | null,
  recallId: number | null,
): ReadonlyMap<number, ReactNode> {
  const { fromHole, toHole } = move;
  return selectedHole === fromHole
    ? new Map([[toHole, renderPointer(recallId)]])
    : new Map([
        [fromHole, renderPointer(recallId, getTraceOffset(move))],
        [toHole, renderMark(recallId)],
      ]);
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
  const [notice, setNotice] = useState<RopeUntanglePlayNotice | null>(null);
  const [stuckProgress, setStuckProgress] =
    useState<RopeUntangleTutorialProgress | null>(null);
  // もう一度始めても、前と同じ知らせとみなされないよう、数え直さない。
  const nextIdRef = useRef(0);
  const boardBoxRef = useRef<HTMLDivElement>(null);

  const { boardState, stepIndex } = progress;
  const playing = progress.phase === "playing";
  const situation = getTutorialSituation(ropeUntangleTutorial, progress);
  const { step } = situation;
  const lingering = playing && finishedStep?.stepIndex === stepIndex;
  const hintRequestable = playing && step === null && !lingering;
  const hint =
    hintRequestable && requestedHint?.ropes === boardState.ropes
      ? requestedHint.move
      : null;
  const stuckHole =
    playing && !lingering
      ? findRopeUntangleTutorialStuckHole(situation, boardState)
      : null;
  const waitsForChoice = open && stuckHole !== null;

  useRopeUntangleSoundEffects(notice, soundProgressByPhase[progress.phase]);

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

  useEffect(() => {
    if (!waitsForChoice) {
      return;
    }
    const timer = window.setTimeout(
      () => setStuckProgress(progress),
      STUCK_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [waitsForChoice, progress]);

  const handleClearAnimationComplete = useCallback(() => {
    setProgress(completeTutorial);
  }, []);

  function perform(action: RopeUntangleTutorialAction): void {
    const current = latestProgressRef.current;
    const next = performTutorialAction(ropeUntangleTutorial, current, action);
    latestProgressRef.current = next;
    nextIdRef.current += 1;
    const id = nextIdRef.current;
    if (next === current || next.violated) {
      setRecall({ stepIndex: current.stepIndex, id });
    }
    if (next === current) {
      return;
    }
    if (next.stepIndex !== current.stepIndex) {
      setFinishedStep({ stepIndex: next.stepIndex, previous: current });
    }
    const { reaction } = next.boardState;
    setNotice(reaction === null ? null : { ...reaction, id });
    setProgress(next);
  }

  const selecting = playing && boardState.selectedHole !== null;
  const releaseSelectionOnEscape = useEffectEvent((event: KeyboardEvent) => {
    const { target } = event;
    // 上に開いた遊び方での Esc は、遊び方を閉じる操作なので、端の選びには効かせない。
    const targetsTutorial =
      target === document.body ||
      (target instanceof Node &&
        boardBoxRef.current?.closest('[role="dialog"]')?.contains(target));
    if (!targetsTutorial || event.key !== "Escape" || event.defaultPrevented) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    perform({ type: "release" });
  });

  useEffect(() => {
    if (!open || !selecting) {
      return;
    }
    // Esc でチュートリアルを閉じる操作は document で受けられるので、それより先に window で受ける。
    window.addEventListener("keydown", releaseSelectionOnEscape, {
      capture: true,
    });
    return () =>
      window.removeEventListener("keydown", releaseSelectionOnEscape, {
        capture: true,
      });
  }, [open, selecting]);

  function reset(): void {
    setFinishedStep(null);
    setRequestedHint(null);
    setRecall(null);
    setNotice(null);
    setStuckProgress(null);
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
    if (!playing) {
      return undefined;
    }
    if (lingering) {
      return boardState.reaction?.type === "moved"
        ? new Map([
            [
              boardState.reaction.toHole,
              <TutorialCue
                key="tutorial"
                kind="acknowledgement"
                id={stepIndex}
                ground="light"
              />,
            ],
          ])
        : undefined;
    }
    if (hint !== null) {
      return createMoveCues(hint, boardState.selectedHole, null);
    }
    switch (step?.task) {
      case undefined:
        return undefined;
      case "move":
        return createMoveCues(step.move, boardState.selectedHole, recallId);
      case "press-covered":
        return new Map([[step.hole, renderPointer(recallId)]]);
      case "uncover":
      case "untangle":
        return new Map([
          ...listRopeUntangleTutorialCandidateHoles(situation, boardState).map(
            (hole) => [hole, renderMark(recallId)] as const,
          ),
          ...(stuckHole !== null && stuckProgress === progress
            ? [[stuckHole, renderPointer(recallId)] as const]
            : []),
        ]);
    }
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
      // 印の動く長さを、盤の幅に合わせる。
      <div
        ref={boardBoxRef}
        style={{ ...boardBoxStyle, containerType: "inline-size" }}
      >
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
              blockNotice={
                !showsGoal && notice?.type === "blocked" ? notice : null
              }
              interactionDisabled={showsGoal || !playing}
              clearing={!showsGoal && progress.phase === "solved"}
              holeOverlays={showsGoal ? undefined : listCues()}
              onPressHole={(hole) => perform({ type: "press", hole })}
              onDropEnd={(fromHole, toHole) =>
                perform({ type: "drop", fromHole, toHole })
              }
              onReleaseSelection={() => perform({ type: "release" })}
              onClearAnimationComplete={handleClearAnimationComplete}
            />
          )}
        </TutorialCrossFadeIntroScene>
      </div>
    );
  }

  const message =
    hint === null || progress.violated
      ? getTutorialMessage(
          ropeUntangleTutorial,
          // 次の手順で外れた手をすぐ打ったら、前の一言を待たずに返す。
          lingering && !progress.violated ? finishedStep.previous : progress,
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

import {
  type ReactNode,
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { HowToPlayDialogControl } from "@/components/how-to-play-dialog-control";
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

/**
 * 端を選ぶまでは、端を行き先の穴まで運ぶしぐさを見せ、選んだ後は行き先の穴を指す。
 * 運んでいる間は、指で隠れない行き先の印だけにする。
 */
function createMoveCues(
  move: RopeUntangleTutorialMove,
  {
    selectedHole,
    carriedHole,
  }: { selectedHole: number | null; carriedHole: number | null },
  recallId: number | null,
): ReadonlyMap<number, ReactNode> {
  const { fromHole, toHole } = move;
  if (carriedHole === fromHole) {
    return new Map([[toHole, renderMark(recallId)]]);
  }
  return selectedHole === fromHole
    ? new Map([[toHole, renderPointer(recallId)]])
    : new Map([
        [fromHole, renderPointer(recallId, getTraceOffset(move))],
        [toHole, renderMark(recallId)],
      ]);
}

/** 遊び方の説明と、それを開いている間かを知らせる。 */
function TutorialHowToPlayDialog({
  onOpenChange,
  ...control
}: HowToPlayDialogControl & { onOpenChange: (open: boolean) => void }) {
  const { open } = control;
  useEffect(() => onOpenChange(open), [open, onOpenChange]);
  return <RopeUntangleHowToPlayDialog {...control} />;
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
    progress: RopeUntangleTutorialProgress;
    move: RopeUntangleTutorialMove | null;
  } | null>(null);
  const [recall, setRecall] = useState<{
    stepIndex: number;
    id: number;
  } | null>(null);
  const [notice, setNotice] = useState<RopeUntanglePlayNotice | null>(null);
  const [stuckProgress, setStuckProgress] =
    useState<RopeUntangleTutorialProgress | null>(null);
  /** 指かマウスで運んでいる端の、元の穴。 */
  const [carriedHole, setCarriedHole] = useState<number | null>(null);
  const [howToPlayOpen, setHowToPlayOpen] = useState(false);
  // もう一度始めても、前と同じ知らせとみなされないよう、数え直さない。
  const nextIdRef = useRef(0);
  const boardBoxRef = useRef<HTMLDivElement>(null);

  const { boardState, stepIndex } = progress;
  const playing = progress.phase === "playing";
  const situation = getTutorialSituation(ropeUntangleTutorial, progress);
  const { step } = situation;
  const lingering = playing && finishedStep?.stepIndex === stepIndex;
  const hintRequestable = playing && step === null && !lingering;
  // 端を選んでも手がかりは残し、盤が変わるか、外れた手を打つと消す。
  const hint =
    hintRequestable &&
    requestedHint !== null &&
    (requestedHint.progress === progress ||
      (!progress.violated &&
        requestedHint.progress.boardState.ropes === boardState.ropes))
      ? requestedHint.move
      : null;
  const stuckHole =
    playing && !lingering
      ? findRopeUntangleTutorialStuckHole(situation, boardState)
      : null;
  const waitsForChoice =
    open && stuckHole !== null && carriedHole === null && !howToPlayOpen;

  const { skipClearSound } = useRopeUntangleSoundEffects(
    notice,
    soundProgressByPhase[progress.phase],
  );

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
    // 端を選んだだけなら、前の知らせを鳴らし直さずに残す。
    if (reaction !== current.boardState.reaction) {
      setNotice(reaction === null ? null : { ...reaction, id });
    }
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
    const grip = { selectedHole: boardState.selectedHole, carriedHole };
    if (hint !== null) {
      return createMoveCues(hint, grip, null);
    }
    switch (step?.task) {
      case undefined:
        return undefined;
      case "move":
        return createMoveCues(step.move, grip, recallId);
      case "press-covered":
      case "uncover":
      case "untangle":
        // 端の無くなった元の穴に、印を残さない。
        if (carriedHole !== null) {
          return undefined;
        }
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
              // 「赤くなったロープ」と言っている間に、赤を消さない。
              blockNoticeHeld
              interactionDisabled={showsGoal || !playing}
              clearing={!showsGoal && progress.phase === "solved"}
              holeOverlays={showsGoal ? undefined : listCues()}
              onPressHole={(hole) => perform({ type: "press", hole })}
              onDropEnd={(fromHole, toHole) =>
                perform({ type: "drop", fromHole, toHole })
              }
              onReleaseSelection={() => perform({ type: "release" })}
              onCarryChange={setCarriedHole}
              onClearSkip={skipClearSound}
              onClearAnimationComplete={handleClearAnimationComplete}
            />
          )}
        </TutorialCrossFadeIntroScene>
      </div>
    );
  }

  // 手順を終えた手の結果を見せる間は、外れた手への一言ではなく、その手順の一言に戻す。次の手順で外れた手をすぐ打ったら、待たずに返す。
  const shownProgress =
    lingering && !progress.violated
      ? { ...finishedStep.previous, violated: false }
      : progress;
  const message =
    hint === null
      ? getTutorialMessage(ropeUntangleTutorial, shownProgress, {
          entry: finish.entry,
          violationSettled: true,
        })
      : ropeUntangleTutorialHintMessage;

  function handleRequestHint(): void {
    // 手がかりの一言と食い違う、動かせない端の赤を消す。
    setNotice(null);
    setRequestedHint({
      progress,
      move: findRopeUntangleTutorialHint(boardState),
    });
  }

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
        <TutorialHowToPlayDialog {...control} onOpenChange={setHowToPlayOpen} />
      )}
      onRequestHint={
        hintRequestable && hint === null ? handleRequestHint : null
      }
      onClose={handleClose}
    />
  );
}

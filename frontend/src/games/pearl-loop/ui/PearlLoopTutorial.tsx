import {
  type CSSProperties,
  type ReactNode,
  useCallback,
  useEffect,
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
import pictogramSvg from "@/games/pearl-loop/assets/pictogram.svg?raw";
import { PEARL_LOOP_DISPLAY_NAME } from "@/games/pearl-loop/display-name";
import type { PearlLoopEdgeStates } from "@/games/pearl-loop/puzzle/edge-state";
import { listPearlLoopErasingEdges } from "@/games/pearl-loop/session/session";
import {
  findPearlLoopTutorialHint,
  findPearlLoopTutorialViolationFixEdge,
  forgetPearlLoopTutorialOffStep,
  getPearlLoopTutorialBoardStatus,
  getPearlLoopTutorialProgressRatio,
  getPearlLoopTutorialStepGuide,
  PEARL_LOOP_TUTORIAL_PROGRESS_STEP_COUNT,
  type PearlLoopTutorialAction,
  type PearlLoopTutorialBoardState,
  type PearlLoopTutorialCellCue,
  type PearlLoopTutorialRuleId,
  pearlLoopTutorial,
  pearlLoopTutorialBoard,
} from "@/games/pearl-loop/tutorial/tutorial";
import { getBoardAspectRatio } from "@/games/pearl-loop/ui/board/board-geometry";
import { ClearSkipButton } from "@/games/pearl-loop/ui/board/ClearSkipButton";
import {
  PearlLoopBoard,
  type PearlLoopBoardStage,
} from "@/games/pearl-loop/ui/board/PearlLoopBoard";
import { PearlLoopGround } from "@/games/pearl-loop/ui/PearlLoopGround";
import { PearlLoopHowToPlayDialog } from "@/games/pearl-loop/ui/PearlLoopHowToPlayDialog";
import { pearlLoopGroundDesign } from "@/games/pearl-loop/ui/pearl-loop-ground-design";
import { usePearlLoopSoundEffects } from "@/games/pearl-loop/ui/use-pearl-loop-sound-effects";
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

type PearlLoopTutorialProgress = TutorialProgress<
  PearlLoopTutorialRuleId,
  PearlLoopTutorialBoardState
>;

type PearlLoopTutorialProps = {
  open: boolean;
  playStart?: TutorialPlayStart;
  /** テストで途中の盤面から始めるために渡す。 */
  initialProgress?: PearlLoopTutorialProgress;
  onClose: () => void;
};

/** 解き終えた盤面では、まだ示していないルールの真珠も合った姿で見せる。 */
const goalSituation = {
  earnedRuleIds: pearlLoopTutorial.rules.map(({ id }) => id),
};

const VIOLATION_MESSAGE_DELAY_MS = 500;

const NEXT_STEP_CUE_DELAY_MS = 900;

/** 糸を残さなかったことの知らせを読み終えられる長さ。 */
const TRIMMED_MESSAGE_DURATION_MS = 2500;

const stageByPhase = {
  intro: "playing",
  playing: "playing",
  solved: "clearing",
  completed: "constellation",
} as const satisfies Record<TutorialPhase, PearlLoopBoardStage>;

const gameProgressByPhase = {
  intro: "playing",
  playing: "playing",
  solved: "clearing",
  completed: "result",
} as const satisfies Record<TutorialPhase, GameProgress>;

const boardStyle = {
  "--board-aspect-ratio": getBoardAspectRatio(pearlLoopTutorialBoard),
} as CSSProperties;

export function PearlLoopTutorial({
  open,
  playStart,
  initialProgress,
  onClose,
}: PearlLoopTutorialProps) {
  const [progress, setProgress] = useState<PearlLoopTutorialProgress>(
    () => initialProgress ?? startTutorial(pearlLoopTutorial),
  );
  const [settledViolationCount, setSettledViolationCount] = useState(0);
  const [hintedEdgeStates, setHintedEdgeStates] =
    useState<PearlLoopEdgeStates | null>(null);
  // 引き終えた糸の結果を見せる間は、一言と印を終えた手順のままにする。
  const [shownStepIndex, setShownStepIndex] = useState(progress.stepIndex);

  const { boardState, phase, stepIndex, violated } = progress;
  const { violationCount, trimmed } = boardState;
  const overdrawing = trimmed && boardState.stoppedCell !== null;
  const { puzzleState } = boardState.session;
  const situation = getTutorialSituation(pearlLoopTutorial, progress);
  const playing = phase === "playing";
  const celebrating = phase === "solved" || phase === "completed";
  const stage = stageByPhase[phase];
  const lingering = playing && shownStepIndex !== stepIndex;
  const violationSettled = violated && settledViolationCount === violationCount;
  const fixEdge =
    playing && violationSettled
      ? findPearlLoopTutorialViolationFixEdge(situation, boardState)
      : null;
  const hintRequestable =
    playing && situation.step === null && !lingering && !violated;
  const hint =
    hintRequestable && hintedEdgeStates === puzzleState
      ? findPearlLoopTutorialHint(boardState)
      : null;
  const stepGuide =
    situation.step === null
      ? null
      : getPearlLoopTutorialStepGuide(situation.step, boardState);
  const guide =
    playing && !lingering && fixEdge === null ? (hint ?? stepGuide) : null;
  const reasonCells = guide?.reasonCells ?? [];
  const spotlitCells =
    guide === null || reasonCells.length === 0
      ? []
      : [...guide.cues.map(({ cell }) => cell), ...reasonCells];
  const pressedEdge = fixEdge ?? hint?.fixEdge ?? null;
  const recallId = boardState.offStep ? boardState.offStepCount : null;

  usePearlLoopSoundEffects(
    pearlLoopTutorialBoard,
    puzzleState,
    boardState.returned ? "returned" : "operated",
    gameProgressByPhase[phase],
  );

  useEffect(() => {
    if (!open || !violated) {
      return;
    }
    // なぞりが行き過ぎて戻る間の一瞬の違反で、一言がちらつかないようにする。
    const timer = window.setTimeout(
      () => setSettledViolationCount(violationCount),
      VIOLATION_MESSAGE_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [open, violated, violationCount]);

  useEffect(() => {
    // 指を離さずに続けている間は次の一言に替えない。引けるように見えて、引けないため。
    if (!open || shownStepIndex === stepIndex || overdrawing) {
      return;
    }
    const timer = window.setTimeout(
      () => {
        setShownStepIndex(stepIndex);
        setProgress((current) => ({
          ...current,
          boardState: forgetPearlLoopTutorialOffStep(current.boardState),
        }));
      },
      trimmed ? TRIMMED_MESSAGE_DURATION_MS : NEXT_STEP_CUE_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [open, shownStepIndex, stepIndex, trimmed, overdrawing]);

  const handleClearAnimationComplete = useCallback(() => {
    setProgress(completeTutorial);
  }, []);

  // 1回の指の動きで続けて届く操作を順に当てるので、描いたときの進み具合ではなく今の値から進める。
  function perform(action: PearlLoopTutorialAction): void {
    setProgress((current) =>
      performTutorialAction(pearlLoopTutorial, current, action),
    );
  }

  function restart(): void {
    setSettledViolationCount(0);
    setHintedEdgeStates(null);
    setShownStepIndex(0);
    setProgress(startTutorial(pearlLoopTutorial));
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

  const finish: TutorialFinish = playStart
    ? {
        entry: "home",
        difficulty: playStart.difficulty,
        onStartPlay: handleStartPlay,
      }
    : { entry: "play", onReturnToPlay: handleClose };

  function getMessage(): TutorialMessage {
    if ((lingering || overdrawing) && boardState.finishedMessage !== null) {
      return boardState.finishedMessage;
    }
    return (
      hint?.message ??
      (playing && !violationSettled ? stepGuide?.message : undefined) ??
      getTutorialMessage(pearlLoopTutorial, progress, {
        entry: finish.entry,
        violationSettled,
      })
    );
  }

  function renderCue(cue: PearlLoopTutorialCellCue) {
    // 縁の黒い印は黒い真珠と紛れるので、白い縁の印を使う。
    return cue.kind === "mark" ? (
      <TutorialCue kind="mark" recallId={recallId} ground="light" />
    ) : (
      <TutorialCue
        kind="pointer"
        placement="center"
        outlined={false}
        swipe={cue.direction}
        swipeSpan={1}
        recallId={recallId}
        ground="light"
      />
    );
  }

  function renderCellOverlays(): Map<number, ReactNode> {
    const cues = guide?.cues ?? [];
    const cells = new Set([...cues.map(({ cell }) => cell), ...spotlitCells]);
    return new Map(
      Array.from(cells, function renderCell(cell) {
        const cue = cues.find((candidate) => candidate.cell === cell);
        return [
          cell,
          <>
            <TutorialSpotlight
              active={spotlitCells.includes(cell)}
              className="inset-0"
            />
            {cue && renderCue(cue)}
          </>,
        ];
      }),
    );
  }

  function renderEdgeOverlays(edge: number): Map<number, ReactNode> {
    return new Map([
      [
        edge,
        <TutorialCue
          key={edge}
          // 指を添えると、糸の横の枝分かれの赤い点や真珠の赤い縁取りを隠す。
          kind="mark"
          recallId={recallId}
          ground="light"
        />,
      ],
    ]);
  }

  function renderBoard({
    scene,
    playing: introPlaying,
    onSceneEnd,
  }: TutorialStageBoardIntro) {
    const guiding = playing && scene === null;
    return (
      <div
        className="relative aspect-(--board-aspect-ratio) w-[min(100cqw,100cqh*var(--board-aspect-ratio),28rem)]"
        style={boardStyle}
      >
        <TutorialCrossFadeIntroScene
          scene={scene}
          playing={introPlaying}
          onSceneEnd={onSceneEnd}
        >
          {function renderScene(showsGoal) {
            const { session } = showsGoal
              ? pearlLoopTutorial.goal()
              : boardState;
            return (
              <PearlLoopBoard
                board={pearlLoopTutorialBoard}
                edgeStates={session.puzzleState}
                status={getPearlLoopTutorialBoardStatus(
                  showsGoal ? goalSituation : situation,
                  session.puzzleState,
                )}
                stage={showsGoal ? "finished-loop" : stage}
                erasingEdges={listPearlLoopErasingEdges(session)}
                interactionDisabled={!playing}
                cellOverlays={guiding ? renderCellOverlays() : undefined}
                edgeOverlays={
                  guiding && pressedEdge !== null
                    ? renderEdgeOverlays(pressedEdge)
                    : undefined
                }
                spotlightArea={guiding && spotlitCells.length > 0}
                onTapEdge={(edge) => perform({ type: "tap", edge })}
                onPressCell={() => perform({ type: "press-cell" })}
                onCycleEdge={(edge) => perform({ type: "cycle", edge })}
                onBeginStroke={(cell) =>
                  perform({ type: "begin-stroke", cell })
                }
                onMoveStroke={(cell) => perform({ type: "move-stroke", cell })}
                onEndStroke={() => perform({ type: "end-stroke" })}
                onCancelStroke={() => perform({ type: "cancel-stroke" })}
                onClearAnimationComplete={handleClearAnimationComplete}
              />
            );
          }}
        </TutorialCrossFadeIntroScene>
        {stage === "clearing" && (
          <ClearSkipButton onSkip={handleClearAnimationComplete} />
        )}
      </div>
    );
  }

  return (
    <TutorialOverlay
      presentation="stage"
      open={open}
      title={PEARL_LOOP_DISPLAY_NAME}
      pictogramSvg={pictogramSvg}
      background={<PearlLoopGround hasTextBelowBoard />}
      groundDesign={pearlLoopGroundDesign}
      intro={pearlLoopTutorial.intro}
      recap={pearlLoopTutorial.rules.map(({ label }) => label)}
      message={getMessage()}
      phase={phase}
      spotlighting={playing && spotlitCells.length > 0}
      progress={celebrating ? 1 : getPearlLoopTutorialProgressRatio(boardState)}
      progressStepCount={PEARL_LOOP_TUTORIAL_PROGRESS_STEP_COUNT}
      finish={finish}
      renderBoard={renderBoard}
      onIntroEnd={() => setProgress(finishTutorialIntro)}
      onRestart={handleRestart}
      renderHowToPlayDialog={(control) => (
        <PearlLoopHowToPlayDialog {...control} />
      )}
      onRequestHint={
        hintRequestable && hint === null
          ? () => setHintedEdgeStates(puzzleState)
          : null
      }
      onClose={handleClose}
    />
  );
}

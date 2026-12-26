import {
  type MouseEvent as ReactMouseEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { TutorialCrossFadeIntroScene } from "@/components/TutorialCrossFadeIntroScene";
import {
  type TutorialFinish,
  TutorialOverlay,
  type TutorialPlayStart,
  type TutorialStageBoardIntro,
} from "@/components/TutorialOverlay";
import type { GameProgress } from "@/games/play";
import pictogramSvg from "@/games/slide-puzzle/assets/pictogram.svg?raw";
import { SLIDE_PUZZLE_DISPLAY_NAME } from "@/games/slide-puzzle/display-name";
import type { SlidePuzzleOperation } from "@/games/slide-puzzle/play/use-slide-puzzle-play";
import type {
  SlidePuzzleBoard as SlidePuzzleBoardState,
  SlidePuzzleTile,
} from "@/games/slide-puzzle/puzzle/state";
import {
  findSlidePuzzleTutorialHintTile,
  getSlidePuzzleTutorialFocusTiles,
  getSlidePuzzleTutorialProgressRatio,
  getSlidePuzzleTutorialStepTile,
  isSlidePuzzleTutorialLureShown,
  isSlidePuzzleTutorialStepCueShownUpfront,
  SLIDE_PUZZLE_TUTORIAL_PROGRESS_STEP_COUNT,
  type SlidePuzzleTutorialBoardState,
  type SlidePuzzleTutorialRuleId,
  slidePuzzleTutorial,
} from "@/games/slide-puzzle/tutorial/tutorial";
import { SlidePuzzleBoard } from "@/games/slide-puzzle/ui/board/SlidePuzzleBoard";
import { SlidePuzzleFrameSpace } from "@/games/slide-puzzle/ui/board/SlidePuzzleFrameSpace";
import type { SlidePuzzleTileCue } from "@/games/slide-puzzle/ui/board/tile-cue";
import { SlidePuzzleGround } from "@/games/slide-puzzle/ui/SlidePuzzleGround";
import { SlidePuzzleHowToPlayDialog } from "@/games/slide-puzzle/ui/SlidePuzzleHowToPlayDialog";
import { slidePuzzleGroundDesign } from "@/games/slide-puzzle/ui/slide-puzzle-ground-design";
import { useSlidePuzzleSoundEffects } from "@/games/slide-puzzle/ui/use-slide-puzzle-sound-effects";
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

type SlidePuzzleTutorialProgress = TutorialProgress<
  SlidePuzzleTutorialRuleId,
  SlidePuzzleTutorialBoardState
>;

type SlidePuzzleTutorialProps = {
  open: boolean;
  playStart?: TutorialPlayStart;
  initialProgress?: SlidePuzzleTutorialProgress;
  onClose: () => void;
};

// スライドしたタイルが収まるのを見届けてから次の印を出す。
const NEXT_CUE_DELAY_MS = 450;

const SEARCH_IDLE_CUE_DELAY_MS = 4000;

const goalBoard = slidePuzzleTutorial.goal().board;

const soundProgressByPhase = {
  intro: "playing",
  playing: "playing",
  solved: "clearing",
  completed: "result",
} as const satisfies Record<TutorialPhase, GameProgress>;

function createOperation(
  id: number,
  before: SlidePuzzleBoardState,
  next: SlidePuzzleTutorialProgress,
): SlidePuzzleOperation | null {
  const { lastMove, board } = next.boardState;
  switch (lastMove?.type) {
    case "rejected":
      return { id, type: "invalid", tileIndex: lastMove.cellIndex };
    case "slid":
      return {
        id,
        type: "slid",
        slide: lastMove.slide,
        boardBefore: before,
        boardAfter: board,
        isClearingMove: next.phase === "solved",
      };
    case undefined:
      return null;
  }
}

function getStepCueDelayMs(
  progress: SlidePuzzleTutorialProgress,
): number | null {
  const situation = getTutorialSituation(slidePuzzleTutorial, progress);
  if (progress.phase !== "playing" || situation.step === null) {
    return null;
  }
  if (!isSlidePuzzleTutorialStepCueShownUpfront(situation)) {
    return SEARCH_IDLE_CUE_DELAY_MS;
  }
  return progress.boardState.lastMove?.type === "slid" ? NEXT_CUE_DELAY_MS : 0;
}

function getTileCues(
  state: SlidePuzzleTutorialBoardState,
  acknowledged: boolean,
  cueTile: SlidePuzzleTile | null,
  recallId: number | null,
  pointed: boolean,
): SlidePuzzleTileCue[] {
  const { lastMove, moveCount } = state;
  const landedCues: SlidePuzzleTileCue[] =
    acknowledged && lastMove?.type === "slid"
      ? lastMove.landedTiles.map((tile) => ({
          tile,
          kind: "landed",
          id: moveCount,
        }))
      : [];
  return cueTile === null
    ? landedCues
    : [
        ...landedCues.filter((cue) => cue.tile !== cueTile),
        recallId === null
          ? { tile: cueTile, kind: "hint", id: 0, pointed }
          : { tile: cueTile, kind: "recall", id: recallId, pointed },
      ];
}

export function SlidePuzzleTutorial({
  open,
  playStart,
  initialProgress,
  onClose,
}: SlidePuzzleTutorialProps) {
  const [progress, setProgress] = useState<SlidePuzzleTutorialProgress>(
    () => initialProgress ?? startTutorial(slidePuzzleTutorial),
  );
  const [operation, setOperation] = useState<SlidePuzzleOperation | null>(null);
  // 効果音は同じ `id` の動きで一度しか鳴らないので、最初からやり直しても前の回と重ならない `id` を振る。
  const operationIdRef = useRef(0);
  const [idleProgress, setIdleProgress] =
    useState<SlidePuzzleTutorialProgress | null>(null);
  const [recall, setRecall] = useState<{
    progress: SlidePuzzleTutorialProgress;
    id: number;
  } | null>(null);
  const [acknowledgedProgress, setAcknowledgedProgress] =
    useState<SlidePuzzleTutorialProgress | null>(null);
  const [finishedStep, setFinishedStep] = useState<{
    progress: SlidePuzzleTutorialProgress;
    previous: SlidePuzzleTutorialProgress;
  } | null>(null);
  const [lingerEndedProgress, setLingerEndedProgress] =
    useState<SlidePuzzleTutorialProgress | null>(null);
  const [hintRequestedProgress, setHintRequestedProgress] =
    useState<SlidePuzzleTutorialProgress | null>(null);

  const situation = getTutorialSituation(slidePuzzleTutorial, progress);
  const guiding = situation.step !== null;
  const solving = progress.phase === "playing";
  const { boardState } = progress;
  const lingering =
    solving &&
    finishedStep?.progress === progress &&
    lingerEndedProgress !== progress;
  const shownProgress =
    lingering && finishedStep ? finishedStep.previous : progress;
  const shownSituation = getTutorialSituation(
    slidePuzzleTutorial,
    shownProgress,
  );
  const recallId = recall?.progress === progress ? recall.id : null;
  const cueDelayMs = getStepCueDelayMs(progress);
  const stepCueShown =
    guiding &&
    !lingering &&
    (cueDelayMs === 0 ||
      recallId !== null ||
      progress.violated ||
      (cueDelayMs !== null && idleProgress === progress));
  const requestedHintShown =
    solving && !guiding && hintRequestedProgress === progress;
  const cueTile = stepCueShown
    ? getSlidePuzzleTutorialStepTile(situation, boardState)
    : requestedHintShown
      ? findSlidePuzzleTutorialHintTile(boardState)
      : null;

  useSlidePuzzleSoundEffects(operation, soundProgressByPhase[progress.phase]);

  useEffect(() => {
    if (!open || !lingering) {
      return;
    }
    const timer = window.setTimeout(
      () => setLingerEndedProgress(progress),
      NEXT_CUE_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [open, progress, lingering]);

  useEffect(() => {
    if (!open || cueDelayMs === null || cueDelayMs === 0) {
      return;
    }
    const timer = window.setTimeout(
      () => setIdleProgress(progress),
      cueDelayMs,
    );
    return () => window.clearTimeout(timer);
  }, [open, progress, cueDelayMs]);

  const handleClearAnimationComplete = useCallback(() => {
    setProgress(completeTutorial);
  }, []);

  function handleIntroEnd(): void {
    setProgress(finishTutorialIntro);
  }

  function recallCue(): void {
    if (guiding) {
      setRecall((current) => ({
        progress,
        id: current?.progress === progress ? current.id + 1 : 0,
      }));
    }
  }

  function handleSlideTile(cellIndex: number): void {
    if (lingering) {
      setLingerEndedProgress(progress);
    }
    const next = performTutorialAction(slidePuzzleTutorial, progress, {
      cellIndex,
    });
    if (next === progress) {
      recallCue();
      return;
    }
    if (next.stepIndex !== progress.stepIndex) {
      setFinishedStep({ progress: next, previous: progress });
    }
    setAcknowledgedProgress(guiding ? next : null);
    setProgress(next);
    operationIdRef.current += 1;
    setOperation(
      createOperation(operationIdRef.current, progress.boardState.board, next),
    );
  }

  function handleBoardAreaClick(event: ReactMouseEvent<HTMLDivElement>): void {
    if (
      solving &&
      event.target instanceof Element &&
      !event.target.closest("button")
    ) {
      recallCue();
    }
  }

  function handleRequestHint(): void {
    setHintRequestedProgress(progress);
  }

  function reset(): void {
    setAcknowledgedProgress(null);
    setFinishedStep(null);
    setLingerEndedProgress(null);
    setIdleProgress(null);
    setRecall(null);
    setHintRequestedProgress(null);
    setOperation(null);
    setProgress(startTutorial(slidePuzzleTutorial));
  }

  function handleRestart(): void {
    reset();
    setProgress(finishTutorialIntro);
  }

  function handleClose(): void {
    reset();
    onClose();
  }

  function handleStartPlay(): void {
    reset();
    playStart?.onStart();
  }

  const finish: TutorialFinish = playStart
    ? {
        entry: "home",
        difficulty: playStart.difficulty,
        onStartPlay: handleStartPlay,
      }
    : { entry: "play", onReturnToPlay: handleClose };

  function getSpotlitTiles(): SlidePuzzleTile[] | null {
    if (!solving) {
      return null;
    }
    const focusTiles = getSlidePuzzleTutorialFocusTiles(
      shownSituation,
      boardState,
    );
    if (focusTiles.length === 0) {
      return null;
    }
    const { lastMove } = boardState;
    const movedTiles =
      lastMove?.type === "slid"
        ? lingering
          ? lastMove.landedTiles
          : []
        : lastMove?.type === "rejected"
          ? [lastMove.tile]
          : [];
    return [
      ...new Set([
        ...focusTiles,
        ...movedTiles,
        ...(cueTile === null ? [] : [cueTile]),
      ]),
    ];
  }
  const spotlitTiles = getSpotlitTiles();

  function getMessage(): TutorialMessage {
    if (recallId !== null || requestedHintShown) {
      return situation.step?.message ?? slidePuzzleTutorial.freePlay;
    }
    return getTutorialMessage(slidePuzzleTutorial, shownProgress, {
      entry: finish.entry,
      // 1回のタップで決まる手なので、一瞬だけ違反になる途中の状態は無い。
      violationSettled: true,
    });
  }

  function renderBoard({
    scene,
    playing,
    onSceneEnd,
  }: TutorialStageBoardIntro) {
    return (
      <TutorialCrossFadeIntroScene
        scene={scene}
        playing={playing}
        onSceneEnd={onSceneEnd}
      >
        {(showsGoal) => (
          // タイルの無い所を押したときに次に押すタイルへ目を向けさせるだけで、キーで押す物は無い。
          <div
            className="mx-auto aspect-square w-[min(100cqw,100cqh,28rem)]"
            onClick={handleBoardAreaClick}
          >
            <SlidePuzzleFrameSpace>
              <SlidePuzzleBoard
                board={showsGoal ? goalBoard : boardState.board}
                operation={showsGoal ? null : operation}
                interactionDisabled={showsGoal || !solving}
                spotlitTiles={showsGoal ? null : spotlitTiles}
                clearing={!showsGoal && progress.phase === "solved"}
                cues={
                  // 円が閉じるのを、収まった合図と重ねずに見せる。
                  showsGoal || !solving
                    ? []
                    : getTileCues(
                        boardState,
                        acknowledgedProgress === progress,
                        cueTile,
                        recallId,
                        !isSlidePuzzleTutorialLureShown(situation, boardState),
                      )
                }
                onSlideTile={handleSlideTile}
                onClearAnimationComplete={handleClearAnimationComplete}
              />
            </SlidePuzzleFrameSpace>
          </div>
        )}
      </TutorialCrossFadeIntroScene>
    );
  }

  return (
    <TutorialOverlay
      presentation="stage"
      open={open}
      title={SLIDE_PUZZLE_DISPLAY_NAME}
      pictogramSvg={pictogramSvg}
      background={<SlidePuzzleGround />}
      groundDesign={slidePuzzleGroundDesign}
      intro={slidePuzzleTutorial.intro}
      recap={slidePuzzleTutorial.rules.map((rule) => rule.label)}
      message={getMessage()}
      phase={progress.phase}
      spotlighting={spotlitTiles !== null}
      progress={
        progress.phase === "solved" || progress.phase === "completed"
          ? 1
          : getSlidePuzzleTutorialProgressRatio(
              shownProgress.stepIndex,
              boardState,
            )
      }
      progressStepCount={SLIDE_PUZZLE_TUTORIAL_PROGRESS_STEP_COUNT}
      finish={finish}
      renderBoard={renderBoard}
      onIntroEnd={handleIntroEnd}
      onRestart={handleRestart}
      renderHowToPlayDialog={(control) => (
        <SlidePuzzleHowToPlayDialog {...control} />
      )}
      onRequestHint={
        solving && !guiding && !lingering && !requestedHintShown
          ? handleRequestHint
          : null
      }
      onClose={handleClose}
    />
  );
}

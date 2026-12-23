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
import type { GameProgress } from "@/games/play";
import pictogramSvg from "@/games/skyscrapers/assets/pictogram.svg?raw";
import { SKYSCRAPERS_DISPLAY_NAME } from "@/games/skyscrapers/display-name";
import type { SkyscrapersOperation } from "@/games/skyscrapers/play/use-skyscrapers-play";
import {
  isSameSkyscrapersViewpoint,
  type SkyscrapersCity,
  type SkyscrapersViewpoint,
} from "@/games/skyscrapers/puzzle/board";
import { describeSkyscrapersLotChange } from "@/games/skyscrapers/session/session";
import {
  describeSkyscrapersTutorialMistake,
  findSkyscrapersTutorialHint,
  getSkyscrapersTutorialCityView,
  getSkyscrapersTutorialCueHeight,
  getSkyscrapersTutorialProgressRatio,
  listSkyscrapersTutorialCueCells,
  SKYSCRAPERS_TUTORIAL_BOARD_SIZE,
  SKYSCRAPERS_TUTORIAL_PROGRESS_STEP_COUNT,
  type SkyscrapersTutorialAction,
  type SkyscrapersTutorialBoardState,
  type SkyscrapersTutorialRuleId,
  skyscrapersTutorial,
} from "@/games/skyscrapers/tutorial/tutorial";
import { SkyscrapersClearAnimation } from "@/games/skyscrapers/ui/board/clear/SkyscrapersClearAnimation";
import { SkyscrapersBoard } from "@/games/skyscrapers/ui/board/SkyscrapersBoard";
import { SkyscrapersGround } from "@/games/skyscrapers/ui/SkyscrapersGround";
import { SkyscrapersHeightPad } from "@/games/skyscrapers/ui/SkyscrapersHeightPad";
import { SkyscrapersHowToPlayDialog } from "@/games/skyscrapers/ui/SkyscrapersHowToPlayDialog";
import { useHeightKeys } from "@/games/skyscrapers/ui/use-height-keys";
import { useSkyscrapersSoundEffects } from "@/games/skyscrapers/ui/use-skyscrapers-sound-effects";
import type { TutorialMessage, TutorialPhase } from "@/games/tutorial";
import {
  completeTutorial,
  finishTutorialIntro,
  getTutorialMessage,
  getTutorialSituation,
  performTutorialAction,
  startTutorial,
  type TutorialProgress,
} from "@/games/tutorial";

type SkyscrapersTutorialProgress = TutorialProgress<
  SkyscrapersTutorialRuleId,
  SkyscrapersTutorialBoardState
>;

type SkyscrapersTutorialProps = {
  open: boolean;
  playStart?: TutorialPlayStart;
  initialProgress?: SkyscrapersTutorialProgress;
  onClose: () => void;
};

const goalCity = getSkyscrapersTutorialCityView(skyscrapersTutorial.goal());

const NEXT_STEP_DELAY_MS = 900;

const gameProgressByPhase = {
  intro: "playing",
  playing: "playing",
  solved: "clearing",
  completed: "result",
} as const satisfies Record<TutorialPhase, GameProgress>;

export function SkyscrapersTutorial({
  open,
  playStart,
  initialProgress,
  onClose,
}: SkyscrapersTutorialProps) {
  const [progress, setProgress] = useState<SkyscrapersTutorialProgress>(
    () => initialProgress ?? startTutorial(skyscrapersTutorial),
  );
  const [hintRequestedCity, setHintRequestedCity] =
    useState<SkyscrapersCity | null>(null);
  const [finishedStep, setFinishedStep] = useState<{
    progress: SkyscrapersTutorialProgress;
    previous: SkyscrapersTutorialProgress;
  } | null>(null);
  const [recall, setRecall] = useState<{
    progress: SkyscrapersTutorialProgress;
    id: number;
  } | null>(null);
  const [operation, setOperation] = useState<SkyscrapersOperation | null>(null);
  const operationIdRef = useRef(0);
  const playAreaRef = useRef<HTMLDivElement>(null);

  const { boardState, phase } = progress;
  const situation = getTutorialSituation(skyscrapersTutorial, progress);
  const playing = phase === "playing";
  const completed = phase === "solved" || phase === "completed";
  const lingeringProgress =
    playing && finishedStep?.progress === progress
      ? finishedStep.previous
      : null;
  const hintRequestable =
    playing &&
    situation.step === null &&
    lingeringProgress === null &&
    !progress.violated;
  // マスを選んでも、選んだマスに建てるまでは手がかりを見せておく。
  const hint =
    hintRequestable && hintRequestedCity === boardState.city
      ? findSkyscrapersTutorialHint(situation, boardState)
      : null;
  const recallId = recall?.progress === progress ? recall.id : null;
  const { lastMove } = boardState;
  const city = getSkyscrapersTutorialCityView(
    lingeringProgress !== null && lastMove !== null
      ? { city: boardState.city, viewpoint: lastMove.viewpoint }
      : boardState,
  );
  const cueShown = playing && lingeringProgress === null;
  const cueCells = cueShown
    ? hint === null
      ? listSkyscrapersTutorialCueCells(situation, boardState)
      : [hint.cellIndex]
    : [];
  const stepCellIndices =
    situation.step?.kind === "build" ? situation.step.cellIndices : [];
  const choosesLot = stepCellIndices.length > 1;
  const achievedCellIndex =
    !progress.violated &&
    lastMove?.fitsStep &&
    lastMove.cellIndex !== null &&
    (lingeringProgress !== null || stepCellIndices.includes(lastMove.cellIndex))
      ? lastMove.cellIndex
      : null;
  const cueHeight = cueShown
    ? getSkyscrapersTutorialCueHeight(situation, boardState)
    : null;
  const cueViewpoint =
    cueShown && situation.step?.kind === "view"
      ? situation.step.viewpoint
      : null;

  useEffect(() => {
    if (!open || lingeringProgress === null) {
      return;
    }
    const timer = window.setTimeout(
      () => setFinishedStep(null),
      NEXT_STEP_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [open, lingeringProgress]);

  function perform(action: SkyscrapersTutorialAction): void {
    if (!playing) {
      return;
    }
    const next = performTutorialAction(skyscrapersTutorial, progress, action);
    if (next === progress) {
      setRecall((current) => ({
        progress,
        id: current?.progress === progress ? current.id + 1 : 0,
      }));
      return;
    }
    setProgress(next);
    // 外の数字を押した手順は、光ったビルを見せながら、すぐ次の一言で関係を伝える。
    setFinishedStep(
      next.stepIndex !== progress.stepIndex && situation.step?.kind === "build"
        ? { progress: next, previous: progress }
        : null,
    );
    const { selectedCellIndex } = boardState;
    if (action.type === "height" && selectedCellIndex !== null) {
      operationIdRef.current += 1;
      setOperation({
        id: operationIdRef.current,
        ...describeSkyscrapersLotChange(
          boardState.city,
          next.boardState.city,
          selectedCellIndex,
        ),
      });
    }
  }

  function requestHint(): void {
    const requested = findSkyscrapersTutorialHint(situation, boardState);
    setHintRequestedCity(boardState.city);
    if (
      requested?.viewpoint &&
      !isSameSkyscrapersViewpoint(requested.viewpoint, boardState.viewpoint)
    ) {
      perform({ type: "view", viewpoint: requested.viewpoint });
    }
  }

  function restart(): void {
    setHintRequestedCity(null);
    setFinishedStep(null);
    setRecall(null);
    setOperation(null);
    setProgress(startTutorial(skyscrapersTutorial));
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

  useHeightKeys({
    areaRef: playAreaRef,
    enabled: open && playing,
    receivesUnfocused: false,
    size: SKYSCRAPERS_TUTORIAL_BOARD_SIZE,
    onCommand(command) {
      if (command.type === "height") {
        perform(command);
        return;
      }
      const { selectedCellIndex } = boardState;
      const height =
        selectedCellIndex === null
          ? null
          : boardState.city.heights[selectedCellIndex];
      if (command.type === "clear" && height) {
        perform({ type: "height", height });
      }
    },
  });

  useSkyscrapersSoundEffects(
    operation,
    gameProgressByPhase[phase],
    SKYSCRAPERS_TUTORIAL_BOARD_SIZE,
  );

  const handleClearAnimationComplete = useCallback(() => {
    setProgress(completeTutorial);
  }, []);

  const finish: TutorialFinish = playStart
    ? {
        entry: "home",
        difficulty: playStart.difficulty,
        onStartPlay: handleStartPlay,
      }
    : { entry: "play", onReturnToPlay: handleClose };

  const mistake =
    playing && !progress.violated
      ? describeSkyscrapersTutorialMistake(situation, boardState)
      : null;
  const message =
    lingeringProgress === null
      ? (hint?.message ?? mistake ?? getProgressMessage(progress))
      : // 直して手順を終えたら、直す前の違反の一言へは戻さない。
        getProgressMessage({ ...lingeringProgress, violated: false });

  function getProgressMessage(
    shown: SkyscrapersTutorialProgress,
  ): TutorialMessage {
    return getTutorialMessage(skyscrapersTutorial, shown, {
      entry: finish.entry,
      // 1回の操作で1棟だけが変わり、途中で一瞬だけ違反になる手が無い。
      violationSettled: true,
    });
  }

  function renderLotCue(cellIndex: number): ReactNode {
    if (cellIndex === achievedCellIndex) {
      return (
        // 高いビルの数字に、上の縁の印を重ねない。
        <span className="absolute inset-0 -top-2">
          <TutorialCue kind="achievement" />
        </span>
      );
    }
    // 一言が「印の」と指す手がかりのほかは、選んだマスの枠に印を重ねない。
    if (
      !cueCells.includes(cellIndex) ||
      (hint === null && cellIndex === boardState.selectedCellIndex)
    ) {
      return null;
    }
    return cueCells.length === 1 && !choosesLot ? (
      <TutorialCue kind="pointer" placement="center" recallId={recallId} />
    ) : (
      <TutorialCue kind="mark" recallId={recallId} />
    );
  }

  function renderClueCue(viewpoint: SkyscrapersViewpoint): ReactNode {
    return cueViewpoint !== null &&
      isSameSkyscrapersViewpoint(cueViewpoint, viewpoint) ? (
      <TutorialCue kind="pointer" placement="center" recallId={recallId} />
    ) : null;
  }

  function renderHeightCue(height: number): ReactNode {
    return height === cueHeight ? (
      <TutorialCue kind="pointer" placement="center" recallId={recallId} />
    ) : null;
  }

  function renderBoard({
    scene,
    playing: scenePlaying,
    onSceneEnd,
  }: TutorialStageBoardIntro) {
    const { selectedCellIndex } = boardState;
    return (
      <div
        ref={playAreaRef}
        className="flex h-[100cqh] w-[100cqw] max-w-md flex-col gap-3 pb-3"
      >
        <div className="min-h-0 flex-1">
          <SkyscrapersClearAnimation
            active={phase === "solved"}
            floorCount={SKYSCRAPERS_TUTORIAL_BOARD_SIZE}
            onComplete={handleClearAnimationComplete}
          >
            <TutorialCrossFadeIntroScene
              scene={scene}
              playing={scenePlaying}
              onSceneEnd={onSceneEnd}
            >
              {(showsGoal) => (
                <SkyscrapersBoard
                  city={showsGoal ? goalCity : city}
                  selectedCellIndex={showsGoal ? null : selectedCellIndex}
                  operation={showsGoal ? null : operation}
                  interactionDisabled={!playing || scene !== null}
                  completed={showsGoal || completed}
                  renderLotOverlay={
                    showsGoal || scene !== null ? undefined : renderLotCue
                  }
                  renderClueOverlay={
                    showsGoal || scene !== null ? undefined : renderClueCue
                  }
                  onSelectCell={(cellIndex) =>
                    perform({ type: "select", cellIndex })
                  }
                  onViewFrom={(viewpoint) =>
                    perform({ type: "view", viewpoint })
                  }
                />
              )}
            </TutorialCrossFadeIntroScene>
          </SkyscrapersClearAnimation>
        </div>
        <SkyscrapersHeightPad
          size={SKYSCRAPERS_TUTORIAL_BOARD_SIZE}
          selectedLot={
            selectedCellIndex === null
              ? null
              : (city.lots[selectedCellIndex] ?? null)
          }
          inputMode="building"
          disabled={!playing || selectedCellIndex === null}
          renderHeightOverlay={renderHeightCue}
          onInputHeight={(height) => perform({ type: "height", height })}
        />
      </div>
    );
  }

  return (
    <TutorialOverlay
      presentation="stage"
      open={open}
      title={SKYSCRAPERS_DISPLAY_NAME}
      pictogramSvg={pictogramSvg}
      background={<SkyscrapersGround />}
      intro={skyscrapersTutorial.intro}
      recap={skyscrapersTutorial.rules.map(({ label }) => label)}
      message={message}
      phase={phase}
      progress={completed ? 1 : getSkyscrapersTutorialProgressRatio(boardState)}
      progressStepCount={SKYSCRAPERS_TUTORIAL_PROGRESS_STEP_COUNT}
      finish={finish}
      renderBoard={renderBoard}
      onIntroEnd={() => setProgress(finishTutorialIntro)}
      onRestart={handleRestart}
      renderHowToPlayDialog={(control) => (
        <SkyscrapersHowToPlayDialog {...control} />
      )}
      onRequestHint={hintRequestable && hint === null ? requestHint : null}
      onClose={handleClose}
    />
  );
}

import { type ReactNode, useCallback, useRef, useState } from "react";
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
import { describeSkyscrapersLotChange } from "@/games/skyscrapers/session/session";
import {
  findSkyscrapersTutorialHint,
  getSkyscrapersTutorialCityView,
  getSkyscrapersTutorialGoalCityView,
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
import type { TutorialPhase } from "@/games/tutorial";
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

const goalCity = getSkyscrapersTutorialGoalCityView();

const gameProgressByPhase = {
  intro: "playing",
  playing: "playing",
  solved: "clearing",
  completed: "result",
} as const satisfies Record<TutorialPhase, GameProgress>;

function ignoreView(): void {}

export function SkyscrapersTutorial({
  open,
  playStart,
  initialProgress,
  onClose,
}: SkyscrapersTutorialProps) {
  const [progress, setProgress] = useState<SkyscrapersTutorialProgress>(
    () => initialProgress ?? startTutorial(skyscrapersTutorial),
  );
  const [hintRequestedProgress, setHintRequestedProgress] =
    useState<SkyscrapersTutorialProgress | null>(null);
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
  const hintRequestable =
    playing && situation.step === null && !progress.violated;
  const hint =
    hintRequestable && hintRequestedProgress === progress
      ? findSkyscrapersTutorialHint(boardState)
      : null;
  const recallId = recall?.progress === progress ? recall.id : null;
  const city = getSkyscrapersTutorialCityView(situation, boardState);
  const cueCells = getCueCells();

  function getCueCells(): number[] {
    if (!playing) {
      return [];
    }
    const cells =
      hint === null
        ? listSkyscrapersTutorialCueCells(situation, boardState)
        : [hint.cellIndex];
    // 選んだマスの輪郭に印を重ねない。
    return cells.filter(
      (cellIndex) => cellIndex !== boardState.selectedCellIndex,
    );
  }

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

  function restart(): void {
    setHintRequestedProgress(null);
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

  const message =
    hint?.message ??
    getTutorialMessage(skyscrapersTutorial, progress, {
      entry: finish.entry,
      // 1回の操作で1棟だけが変わり、途中で一瞬だけ違反になる手が無い。
      violationSettled: true,
    });

  function renderLotCue(cellIndex: number): ReactNode {
    if (!cueCells.includes(cellIndex)) {
      return null;
    }
    return cueCells.length === 1 ? (
      <TutorialCue kind="pointer" placement="center" recallId={recallId} />
    ) : (
      <TutorialCue kind="mark" recallId={recallId} />
    );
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
                  onSelectCell={(cellIndex) =>
                    perform({ type: "select", cellIndex })
                  }
                  onViewFrom={ignoreView}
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
      onRequestHint={
        hintRequestable && hint === null
          ? () => setHintRequestedProgress(progress)
          : null
      }
      onClose={handleClose}
    />
  );
}

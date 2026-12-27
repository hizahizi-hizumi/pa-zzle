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
import { SKYSCRAPERS_DISPLAY_NAME } from "@/games/skyscrapers/display-name";
import type { SkyscrapersOperation } from "@/games/skyscrapers/play/use-skyscrapers-play";
import {
  getSkyscrapersCellPosition,
  isSameSkyscrapersViewpoint,
  type SkyscrapersCity,
  type SkyscrapersViewpoint,
} from "@/games/skyscrapers/puzzle/board";
import { describeSkyscrapersLotChange } from "@/games/skyscrapers/session/session";
import {
  describeSkyscrapersTutorialMistake,
  findSkyscrapersTutorialHint,
  getSkyscrapersTutorialCityView,
  getSkyscrapersTutorialProgressRatio,
  listSkyscrapersTutorialCueCells,
  listSkyscrapersTutorialCueHeights,
  SKYSCRAPERS_TUTORIAL_BOARD_SIZE,
  SKYSCRAPERS_TUTORIAL_PROGRESS_STEP_COUNT,
  type SkyscrapersTutorialAction,
  type SkyscrapersTutorialBoardState,
  type SkyscrapersTutorialRuleId,
  skyscrapersTutorial,
} from "@/games/skyscrapers/tutorial/tutorial";
import { SkyscrapersClearAnimation } from "@/games/skyscrapers/ui/board/clear/SkyscrapersClearAnimation";
import {
  SKYSCRAPERS_CLUE_BAND_PX,
  SkyscrapersBoard,
} from "@/games/skyscrapers/ui/board/SkyscrapersBoard";
import { SkyscrapersGround } from "@/games/skyscrapers/ui/SkyscrapersGround";
import { SkyscrapersHeightPad } from "@/games/skyscrapers/ui/SkyscrapersHeightPad";
import { SkyscrapersHowToPlayDialog } from "@/games/skyscrapers/ui/SkyscrapersHowToPlayDialog";
import { skyscrapersGroundDesign } from "@/games/skyscrapers/ui/skyscrapers-ground-design";
import { skyscrapersPictogram } from "@/games/skyscrapers/ui/skyscrapers-pictogram";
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

/** 左右の端を、外の数字の帯を除いた盤面にそろえる。5.125rem は、高さのキーと盤面の上下に空ける余白。 */
const HEIGHT_PAD_WIDTH = `calc(min(100cqw, 28rem, 100cqh - 5.125rem) - ${SKYSCRAPERS_CLUE_BAND_PX * 2}px)`;

type SkyscrapersTutorialProps = {
  open: boolean;
  playStart?: TutorialPlayStart;
  initialProgress?: SkyscrapersTutorialProgress;
  onClose: () => void;
};

const goalCity = getSkyscrapersTutorialCityView(skyscrapersTutorial.goal());

/** 手の結果を見せてから、次の一言へ替えるか「次へ」を出すまでの時間。 */
const MOVE_RESULT_DELAY_MS = 900;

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
  const [hintedCity, setHintedCity] = useState<SkyscrapersCity | null>(null);
  const [finishedStep, setFinishedStep] = useState<{
    progress: SkyscrapersTutorialProgress;
    previous: SkyscrapersTutorialProgress;
    settled: boolean;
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
    hintRequestable && hintedCity === boardState.city
      ? findSkyscrapersTutorialHint(situation, boardState)
      : null;
  const recallId = recall?.progress === progress ? recall.id : null;
  const { lastMove } = boardState;
  const city = getSkyscrapersTutorialCityView(
    lingeringProgress !== null && lastMove !== null
      ? { city: boardState.city, viewpoint: lastMove.viewpoint }
      : boardState,
  );
  const finishedStepDefinition =
    lingeringProgress === null
      ? null
      : getTutorialSituation(skyscrapersTutorial, lingeringProgress).step;
  const resultMessage = finishedStepDefinition?.resultMessage ?? null;
  const advanceable =
    lingeringProgress !== null &&
    resultMessage !== null &&
    finishedStep?.settled === true;
  const cueShown = playing && lingeringProgress === null;
  const cueCells = cueShown
    ? hint === null
      ? listSkyscrapersTutorialCueCells(situation, boardState)
      : [hint.cellIndex]
    : [];
  const choosesLot =
    situation.step?.kind === "build" && situation.step.cellIndices.length > 1;
  const achievedCellIndex =
    finishedStepDefinition?.kind === "build"
      ? finishedStepDefinition.targetCellIndex
      : null;
  const cueHeights = cueShown
    ? listSkyscrapersTutorialCueHeights(
        situation,
        boardState,
        hint?.cellIndex ?? null,
      )
    : [];
  const cueViewpoint =
    cueShown && situation.step?.kind === "view"
      ? situation.step.viewpoint
      : null;

  useEffect(() => {
    if (!open || finishedStep === null || finishedStep.settled) {
      return;
    }
    const timer = window.setTimeout(
      () =>
        setFinishedStep(
          resultMessage === null ? null : { ...finishedStep, settled: true },
        ),
      MOVE_RESULT_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [open, finishedStep, resultMessage]);

  function advance(): void {
    setFinishedStep(null);
  }

  function recallCue(): void {
    if (!cueShown) {
      return;
    }
    setRecall((current) => ({
      progress,
      id: current?.progress === progress ? current.id + 1 : 0,
    }));
  }

  function perform(
    action: SkyscrapersTutorialAction,
    { silent = false } = {},
  ): void {
    if (!playing) {
      return;
    }
    // 結果の一言を読んでいる間は、街のどこを押しても次の一言へ進むだけにし、読み飛ばしたまま手を打たせない。
    if (resultMessage !== null) {
      if (advanceable) {
        advance();
      }
      return;
    }
    const next = performTutorialAction(skyscrapersTutorial, progress, action);
    if (next === progress) {
      recallCue();
      return;
    }
    setProgress(next);
    setFinishedStep(
      next.stepIndex === progress.stepIndex
        ? null
        : { progress: next, previous: progress, settled: false },
    );
    const { selectedCellIndex } = boardState;
    if (action.type === "height" && selectedCellIndex !== null) {
      operationIdRef.current += 1;
      setOperation({
        id: operationIdRef.current,
        silent,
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
    if (requested === null) {
      return;
    }
    setHintedCity(boardState.city);
    const current = boardState.viewpoint;
    const viewpoint = requested.viewpoint;
    if (isSameSkyscrapersViewpoint(viewpoint, current)) {
      return;
    }
    // 手がかりと関係の無い光は、同じ数字をもう一度押したときと同じに消す。
    const pressed = viewpoint ?? current;
    if (pressed !== null) {
      perform({ type: "view", viewpoint: pressed });
    }
  }

  function restart(): void {
    setHintedCity(null);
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
        perform({ type: "height", height }, { silent: true });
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
        (resultMessage ??
        getProgressMessage({ ...lingeringProgress, violated: false }));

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
      return <TutorialCue kind="achievement" placement="corner" />;
    }
    // 選んだマスは色が変わるので、印を重ねない。次に押す高さのボタンのほうに印を付ける。
    if (
      !cueCells.includes(cellIndex) ||
      cellIndex === boardState.selectedCellIndex
    ) {
      return null;
    }
    return cueCells.length === 1 &&
      !choosesLot &&
      !hasNumberBelow(cellIndex) ? (
      <TutorialCue kind="pointer" placement="center" recallId={recallId} />
    ) : (
      <TutorialCue kind="mark" recallId={recallId} />
    );
  }

  /** 指は印の下へはみ出すので、すぐ下にビルか外の数字があると、その数字を隠す。 */
  function hasNumberBelow(cellIndex: number): boolean {
    const size = SKYSCRAPERS_TUTORIAL_BOARD_SIZE;
    const { row, column } = getSkyscrapersCellPosition(size, cellIndex);
    return row === size - 1
      ? city.clues.some(
          ({ viewpoint }) =>
            viewpoint.side === "bottom" && viewpoint.index === column,
        )
      : (city.lots[cellIndex + size]?.height ?? null) !== null;
  }

  function renderClueCue(viewpoint: SkyscrapersViewpoint): ReactNode {
    return cueViewpoint !== null &&
      isSameSkyscrapersViewpoint(cueViewpoint, viewpoint) ? (
      <TutorialCue kind="pointer" recallId={recallId} />
    ) : null;
  }

  function renderHeightCue(height: number): ReactNode {
    if (!cueHeights.includes(height)) {
      return null;
    }
    return cueHeights.length === 1 ? (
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
        className="flex h-[100cqh] w-[100cqw] max-w-md flex-col gap-3 py-1.5"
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
                  lightsMatchedClues={false}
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
        <div
          className="relative self-center"
          style={{ width: HEIGHT_PAD_WIDTH }}
        >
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
          {/* 空き地を選ぶ前は高さのボタンを押せないので、先に押す所へ目を向けさせる。 */}
          {playing && selectedCellIndex === null && (
            <div
              className="absolute inset-0"
              onPointerDown={advanceable ? advance : recallCue}
            />
          )}
        </div>
      </div>
    );
  }

  return (
    <TutorialOverlay
      presentation="stage"
      open={open}
      title={SKYSCRAPERS_DISPLAY_NAME}
      pictogram={skyscrapersPictogram}
      background={<SkyscrapersGround />}
      groundDesign={skyscrapersGroundDesign}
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
      onAdvance={advanceable ? advance : null}
      onClose={handleClose}
    />
  );
}

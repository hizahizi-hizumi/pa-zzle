import { type CSSProperties, useCallback, useRef, useState } from "react";
import { TutorialCrossFadeIntroScene } from "@/components/TutorialCrossFadeIntroScene";
import {
  type TutorialFinish,
  TutorialOverlay,
  type TutorialPlayStart,
  type TutorialStageBoardIntro,
} from "@/components/TutorialOverlay";
import type { GameProgress } from "@/games/play";
import {
  completeTutorial,
  finishTutorialIntro,
  getTutorialMessage,
  getTutorialSituation,
  performTutorialAction,
  startTutorial,
  type TutorialMessage,
  type TutorialProgress,
} from "@/games/tutorial";
import pictogramSvg from "@/games/water-sort/assets/pictogram.svg?raw";
import { WATER_SORT_DISPLAY_NAME } from "@/games/water-sort/display-name";
import type { WaterSortOperation } from "@/games/water-sort/play/use-water-sort-play";
import {
  describeWaterSortTutorialFreePlay,
  describeWaterSortTutorialStep,
  findWaterSortTutorialHintBottleIndex,
  getWaterSortTutorialProgressRatio,
  getWaterSortTutorialStepBottleIndex,
  listWaterSortTutorialCompletedBottleIndices,
  WATER_SORT_TUTORIAL_PROGRESS_STEP_COUNT,
  type WaterSortTutorialBoardState,
  type WaterSortTutorialRuleId,
  waterSortTutorial,
} from "@/games/water-sort/tutorial/tutorial";
import type { WaterSortBottleCue } from "@/games/water-sort/ui/board/bottle-cue";
import { STANDARD_TUBE_ASPECT_RATIO } from "@/games/water-sort/ui/board/test-tube/test-tube-geometry";
import {
  WATER_SORT_SINGLE_ROW_GAP_PX,
  WaterSortBoard,
} from "@/games/water-sort/ui/board/WaterSortBoard";
import { useWaterSortSoundEffects } from "@/games/water-sort/ui/use-water-sort-sound-effects";
import { WaterSortGround } from "@/games/water-sort/ui/WaterSortGround";
import { WaterSortHowToPlayDialog } from "@/games/water-sort/ui/WaterSortHowToPlayDialog";
import { waterSortGroundDesign } from "@/games/water-sort/ui/water-sort-ground-design";
import { prefersReducedMotion } from "@/lib/motion";

type WaterSortTutorialProgress = TutorialProgress<
  WaterSortTutorialRuleId,
  WaterSortTutorialBoardState
>;

type WaterSortTutorialProps = {
  open: boolean;
  playStart?: TutorialPlayStart;
  initialProgress?: WaterSortTutorialProgress;
  onClose: () => void;
};

const goalBottles = waterSortTutorial.goal().bottles;

const BOTTLE_COUNT = waterSortTutorial.start().bottles.length;
const BOTTLE_GAPS = `${WATER_SORT_SINGLE_ROW_GAP_PX * (BOTTLE_COUNT - 1)}px`;
/** 試験管立ての横木は、両端の試験管より隙間の半分ずつ外へ出る。 */
const RACK_OVERHANG = `${WATER_SORT_SINGLE_ROW_GAP_PX}px`;

const POINTER_ROOM = "3rem";

const POUR_ROOM_RATIO = 1.5;

/** 注ぐ動きと選んだ試験管の持ち上げが上の見出しにかからないよう、上に余白を取る。 */
const boardFrameStyle = {
  "--bottle": `min(calc((100cqw - ${BOTTLE_GAPS} - ${RACK_OVERHANG}) / ${BOTTLE_COUNT}), calc((100cqh - ${POINTER_ROOM}) / ${POUR_ROOM_RATIO + 1 / STANDARD_TUBE_ASPECT_RATIO}), 4.75rem)`,
  width: `calc(var(--bottle) * ${BOTTLE_COUNT} + ${BOTTLE_GAPS})`,
  boxSizing: "content-box",
  paddingTop: `calc(var(--bottle) * ${POUR_ROOM_RATIO})`,
  paddingBottom: POINTER_ROOM,
} as CSSProperties;

function canAnimatePour(): boolean {
  return (
    typeof HTMLElement.prototype.animate === "function" &&
    !prefersReducedMotion()
  );
}

const gameProgressByPhase = {
  intro: "playing",
  playing: "playing",
  solved: "clearing",
  completed: "result",
} as const satisfies Record<WaterSortTutorialProgress["phase"], GameProgress>;

function createOperation(
  next: WaterSortTutorialProgress,
  id: number,
): WaterSortOperation | null {
  const { lastMove, bottles } = next.boardState;
  switch (lastMove?.type) {
    case "selected":
      return {
        id,
        type: "source-selected",
        bottleIndex: lastMove.bottleIndex,
      };
    case "deselected":
      return {
        id,
        type: "source-deselected",
        bottleIndex: lastMove.bottleIndex,
      };
    case "rejected":
      return {
        id,
        type: "invalid",
        bottleIndex: lastMove.bottleIndex,
      };
    case "poured":
      return {
        id,
        type: "poured",
        sourceBottleIndex: lastMove.move.sourceBottleIndex,
        destinationBottleIndex: lastMove.move.destinationBottleIndex,
        stateBefore: lastMove.stateBefore,
        stateAfter: bottles,
        isClearingMove: next.phase === "solved",
      };
    case undefined:
      return null;
  }
}

function getBottleCues(
  completedBottleIndices: readonly number[],
  hintBottleIndex: number | null,
  recallId: number | null,
): WaterSortBottleCue[] {
  return [
    ...completedBottleIndices.map(
      (bottleIndex) => ({ bottleIndex, kind: "completed", id: 0 }) as const,
    ),
    ...(hintBottleIndex === null
      ? []
      : [
          recallId === null
            ? ({ bottleIndex: hintBottleIndex, kind: "hint", id: 0 } as const)
            : ({
                bottleIndex: hintBottleIndex,
                kind: "recall",
                id: recallId,
              } as const),
        ]),
  ];
}

export function WaterSortTutorial({
  open,
  playStart,
  initialProgress,
  onClose,
}: WaterSortTutorialProps) {
  const [progress, setProgress] = useState<WaterSortTutorialProgress>(
    () => initialProgress ?? startTutorial(waterSortTutorial),
  );
  const [operation, setOperation] = useState<WaterSortOperation | null>(null);
  const [pouring, setPouring] = useState(false);
  const [progressBeforePour, setProgressBeforePour] =
    useState<WaterSortTutorialProgress | null>(null);
  const [hintRequestedProgress, setHintRequestedProgress] =
    useState<WaterSortTutorialProgress | null>(null);
  // 操作の `id` は、もう一度始めても本番の効果音が同じ知らせとみなさないよう、開いている間ずっと増やす。
  const nextOperationIdRef = useRef(1);
  const [recall, setRecall] = useState<{
    progress: WaterSortTutorialProgress;
    id: number;
  } | null>(null);
  const situation = getTutorialSituation(waterSortTutorial, progress);
  const guiding = situation.step !== null;
  const { boardState } = progress;
  const solving = progress.phase === "playing";
  const requestedHintShown = !guiding && hintRequestedProgress === progress;
  const recallId = recall?.progress === progress ? recall.id : null;
  const shownProgress = progressBeforePour ?? progress;
  const guidedPourShowing =
    progressBeforePour !== null &&
    getTutorialSituation(waterSortTutorial, progressBeforePour).step !== null;
  const hintBottleIndex =
    !solving || pouring
      ? null
      : guiding
        ? getWaterSortTutorialStepBottleIndex(situation, boardState)
        : requestedHintShown
          ? findWaterSortTutorialHintBottleIndex(boardState)
          : null;

  const violationShown =
    progress.violated &&
    recallId === null &&
    !(requestedHintShown && hintBottleIndex !== null);

  useWaterSortSoundEffects(operation, gameProgressByPhase[progress.phase]);

  function handleRequestHint(): void {
    setHintRequestedProgress(progress);
  }

  const handleClearAnimationComplete = useCallback(() => {
    setProgress(completeTutorial);
  }, []);

  const handlePourAnimationActivityChange = useCallback((active: boolean) => {
    setPouring(active);
    if (!active) {
      setProgressBeforePour(null);
    }
  }, []);

  function handleIntroEnd(): void {
    setProgress(finishTutorialIntro);
  }

  function handleSelectBottle(bottleIndex: number): void {
    const next = performTutorialAction(waterSortTutorial, progress, {
      bottleIndex,
    });
    if (next === progress) {
      if (guiding) {
        setRecall((current) => ({
          progress,
          id: current?.progress === progress ? current.id + 1 : 0,
        }));
      }
      return;
    }
    setProgress(next);
    if (next.boardState.lastMove?.type === "poured" && canAnimatePour()) {
      setProgressBeforePour((held) => held ?? { ...progress, violated: false });
    }
    setOperation(createOperation(next, nextOperationIdRef.current++));
  }

  function reset(): void {
    setHintRequestedProgress(null);
    setProgressBeforePour(null);
    setRecall(null);
    setOperation(null);
    setProgress(startTutorial(waterSortTutorial));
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

  function describeProgress(
    shown: WaterSortTutorialProgress,
    violationOnScreen: boolean,
  ): TutorialMessage {
    if (shown.phase === "playing" && !violationOnScreen) {
      const { step } = getTutorialSituation(waterSortTutorial, shown);
      return step !== null
        ? describeWaterSortTutorialStep(step, shown.boardState)
        : describeWaterSortTutorialFreePlay(shown.boardState);
    }
    return getTutorialMessage(
      waterSortTutorial,
      { ...shown, violated: violationOnScreen },
      {
        entry: finish.entry,
        // 1回のタップで決まる手なので、一瞬だけ違反になる途中の状態は無い。
        violationSettled: true,
      },
    );
  }

  const message =
    progressBeforePour !== null
      ? describeProgress(progressBeforePour, false)
      : describeProgress(progress, violationShown);
  const progressRatio =
    shownProgress.phase === "solved" || shownProgress.phase === "completed"
      ? 1
      : getWaterSortTutorialProgressRatio(
          shownProgress.stepIndex,
          shownProgress.boardState,
        );

  const cues = getBottleCues(
    listWaterSortTutorialCompletedBottleIndices(shownProgress.boardState),
    hintBottleIndex,
    recallId,
  );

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
          <div className="flex size-full items-end justify-center">
            <div className="flex justify-center" style={boardFrameStyle}>
              <WaterSortBoard
                layout="single-row"
                state={showsGoal ? goalBottles : boardState.bottles}
                sourceBottleIndex={
                  showsGoal ? null : boardState.sourceBottleIndex
                }
                operation={showsGoal ? null : operation}
                interactionDisabled={showsGoal || !solving || guidedPourShowing}
                cues={showsGoal ? [] : cues}
                onSelectBottle={handleSelectBottle}
                onPourAnimationActivityChange={
                  showsGoal ? undefined : handlePourAnimationActivityChange
                }
                onClearAnimationComplete={
                  showsGoal ? undefined : handleClearAnimationComplete
                }
              />
            </div>
          </div>
        )}
      </TutorialCrossFadeIntroScene>
    );
  }

  return (
    <TutorialOverlay
      presentation="stage"
      open={open}
      title={WATER_SORT_DISPLAY_NAME}
      pictogramSvg={pictogramSvg}
      background={<WaterSortGround />}
      groundDesign={waterSortGroundDesign}
      intro={waterSortTutorial.intro}
      recap={waterSortTutorial.rules.map((rule) => rule.label)}
      message={message}
      phase={shownProgress.phase}
      progress={progressRatio}
      progressStepCount={WATER_SORT_TUTORIAL_PROGRESS_STEP_COUNT}
      finish={finish}
      renderBoard={renderBoard}
      onIntroEnd={handleIntroEnd}
      onRestart={handleRestart}
      renderHowToPlayDialog={(control) => (
        <WaterSortHowToPlayDialog {...control} />
      )}
      onRequestHint={
        solving && !guiding && !requestedHintShown ? handleRequestHint : null
      }
      onClose={handleClose}
    />
  );
}

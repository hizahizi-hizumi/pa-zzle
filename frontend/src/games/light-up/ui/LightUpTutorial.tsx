import {
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import { TutorialCrossFadeIntroScene } from "@/components/TutorialCrossFadeIntroScene";
import { TutorialCue, type TutorialCueGround } from "@/components/TutorialCue";
import {
  type TutorialFinish,
  TutorialOverlay,
  type TutorialPlayStart,
  type TutorialStageBoardIntro,
} from "@/components/TutorialOverlay";
import { TutorialSpotlight } from "@/components/TutorialSpotlight";
import pictogramSvg from "@/games/light-up/assets/pictogram.svg?raw";
import { LIGHT_UP_DISPLAY_NAME } from "@/games/light-up/display-name";
import {
  getLightUpOperationType,
  type LightUpOperation,
} from "@/games/light-up/play/use-light-up-play";
import type { LightUpPlacement } from "@/games/light-up/puzzle/board";
import type { LightUpCycleDirection } from "@/games/light-up/puzzle/transitions";
import type { LightUpCellView } from "@/games/light-up/session/session";
import {
  findLightUpTutorialHint,
  findLightUpTutorialViolationFixCellIndex,
  getLightUpTutorialCellViews,
  getLightUpTutorialGoalCellViews,
  getLightUpTutorialProgressRatio,
  getLightUpTutorialStepCellIndices,
  isLightUpTutorialOffStepMove,
  LIGHT_UP_TUTORIAL_BOARD_SIZE,
  LIGHT_UP_TUTORIAL_PROGRESS_STEP_COUNT,
  type LightUpTutorialAction,
  type LightUpTutorialBoardState,
  type LightUpTutorialRuleId,
  lightUpTutorial,
  listLightUpTutorialViolatingCellIndices,
} from "@/games/light-up/tutorial/tutorial";
import { listLightUpClearSteps } from "@/games/light-up/ui/board/clear/clear-steps";
import { LightUpClearAnimation } from "@/games/light-up/ui/board/clear/LightUpClearAnimation";
import { LightUpBoard } from "@/games/light-up/ui/board/LightUpBoard";
import { LightUpGround } from "@/games/light-up/ui/LightUpGround";
import { LightUpHowToPlayDialog } from "@/games/light-up/ui/LightUpHowToPlayDialog";
import { useLightUpSoundEffects } from "@/games/light-up/ui/use-light-up-sound-effects";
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

type LightUpTutorialProps = {
  open: boolean;
  /** ゲームのホームから開いたときだけ渡す。渡さなければプレイ中に開いたとみなす。 */
  playStart?: TutorialPlayStart;
  /** 開いたときの進行。渡さなければ入口から始める。閉じる・もう一度では、渡した進行によらず始めからにする。 */
  initialProgress?: LightUpTutorialProgress;
  onClose: () => void;
};

type LightUpTutorialProgress = TutorialProgress<
  LightUpTutorialRuleId,
  LightUpTutorialBoardState
>;

/** 置いた電球への応えと光を見せてから、次の手順の一言と印に替える。 */
const NEXT_STEP_CUE_DELAY_MS = 900;

/** 置く所を探させる手順で、手が止まってから指を出すまでの間。 */
const IDLE_HINT_DELAY_MS = 4000;

const goalCellViews = getLightUpTutorialGoalCellViews();

/** 本番と同じ効果音を、本番のプレイの進行に当てはめて鳴らす。解けた盤面の演出の間が、本番の完成演出の間に当たる。 */
const soundProgressByPhase = {
  intro: "playing",
  playing: "playing",
  solved: "clearing",
  completed: "result",
} as const satisfies Record<TutorialPhase, GameProgress>;

/** 押されたのに受け付けなかった手への応え。`id` は押されるたびに増やし、続けて押されても応え直す。 */
type LightUpTutorialRejection = {
  id: number;
  /** 印の無いマスを押した（印を濃くし直す）か、探させる手順で手順に無い所に置こうとした（一言で返す）か。 */
  kind: "recall" | "off-step";
  progress: LightUpTutorialProgress;
};

/** 床の明るさに合わせた、印と合図を描く地。柱と暗い床は暗い地、照らされた床は明るい地。 */
function getCueGround(view: LightUpCellView | undefined): TutorialCueGround {
  return view?.lit ? "light" : "dark";
}

export function LightUpTutorial({
  open,
  playStart,
  initialProgress,
  onClose,
}: LightUpTutorialProps) {
  const [progress, setProgress] = useState<LightUpTutorialProgress>(
    () => initialProgress ?? startTutorial(lightUpTutorial),
  );
  const [rejection, setRejection] = useState<LightUpTutorialRejection | null>(
    null,
  );
  const [idleProgress, setIdleProgress] =
    useState<LightUpTutorialProgress | null>(null);
  const [hintRequestedProgress, setHintRequestedProgress] =
    useState<LightUpTutorialProgress | null>(null);
  // 手順を終えた手の進行と、その手の前の進行。置いた電球の光を見せる間は、一言と印も終えた手順のままにする。
  const [finishedStep, setFinishedStep] = useState<{
    progress: LightUpTutorialProgress;
    previous: LightUpTutorialProgress;
  } | null>(null);
  const [lingerEndedProgress, setLingerEndedProgress] =
    useState<LightUpTutorialProgress | null>(null);
  const [operation, setOperation] = useState<LightUpOperation | null>(null);
  // 開き直しても同じ知らせとみなされないよう、もう一度始めても数え直さない。
  const operationIdRef = useRef(0);
  const rejectionIdRef = useRef(0);

  const situation = getTutorialSituation(lightUpTutorial, progress);
  const { boardState } = progress;
  const lingering =
    progress.phase === "playing" &&
    finishedStep?.progress === progress &&
    lingerEndedProgress !== progress;
  const shownProgress =
    lingering && finishedStep ? finishedStep.previous : progress;
  const shownSituation = getTutorialSituation(lightUpTutorial, shownProgress);
  const shownStep = shownSituation.step;
  // 終えた手順を残して見せる間は、次の手順で伝えるルールの知らせ（数字の比べなど）をまだ出さない。
  const cellViews = getLightUpTutorialCellViews(shownSituation, boardState);
  const guiding = situation.step !== null;
  const playing = progress.phase === "playing";

  // 置く所を探させる手順は、手が止まったら指を出して、押す所を示す。
  const searching =
    playing &&
    !lingering &&
    situation.step !== null &&
    situation.step.markedCellIndices.length === 0;
  const idle = searching && idleProgress === progress;
  // 手を離した後は、自分で解いている間に割り込まないよう、手がかりは求められたときだけ見せる。最後の手順の結果を見せている間は、その一言を保つ。
  const hintRequestable =
    playing && !guiding && !lingering && !progress.violated;
  const hint =
    hintRequestable && hintRequestedProgress === progress
      ? findLightUpTutorialHint(situation, boardState)
      : null;
  // 手を離した後と、置く所を探させる手順では、ルールに合わない所ができたら直す電球に印を付ける。印のある手順では、その電球も印の中にある。
  const fixCueShown =
    playing &&
    progress.violated &&
    (situation.step === null || situation.step.markedCellIndices.length === 0);
  const violationFixCellIndex = fixCueShown
    ? findLightUpTutorialViolationFixCellIndex(situation, boardState)
    : null;

  const stepCellIndices =
    playing && !lingering && guiding && (!searching || idle)
      ? getLightUpTutorialStepCellIndices(situation, boardState)
      : [];
  const cueCellIndices =
    violationFixCellIndex !== null
      ? [violationFixCellIndex]
      : hint
        ? [hint.cellIndex]
        : stepCellIndices;
  // 押すマスが1つのときだけ指を添える。印の付いた候補から選ばせる手順は、印だけにして選ばせる。
  const pointed = cueCellIndices.length === 1;
  // 違反が残る間の手順に無い手は、一言を直し方のまま保つので、直す電球の指を濃くし直して応える。
  const recallId =
    rejection?.progress === progress &&
    (rejection.kind === "recall" || progress.violated)
      ? rejection.id
      : null;

  const clearStepCount = listLightUpClearSteps(
    LIGHT_UP_TUTORIAL_BOARD_SIZE,
    cellViews,
  ).stepCount;
  useLightUpSoundEffects(
    operation,
    soundProgressByPhase[progress.phase],
    clearStepCount,
  );

  useEffect(() => {
    if (!open || !lingering) {
      return;
    }
    const timer = window.setTimeout(
      () => setLingerEndedProgress(progress),
      NEXT_STEP_CUE_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [open, progress, lingering]);

  useEffect(() => {
    if (!open || !searching) {
      return;
    }
    const timer = window.setTimeout(
      () => setIdleProgress(progress),
      IDLE_HINT_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [open, progress, searching]);

  const handleClearAnimationComplete = useCallback(() => {
    setProgress(completeTutorial);
  }, []);

  function handleIntroEnd(): void {
    setProgress(finishTutorialIntro);
  }

  function reject(kind: LightUpTutorialRejection["kind"]): void {
    rejectionIdRef.current += 1;
    setRejection({ id: rejectionIdRef.current, kind, progress });
  }

  function perform(action: LightUpTutorialAction): void {
    if (!playing) {
      return;
    }
    const next = performTutorialAction(lightUpTutorial, progress, action);
    if (next === progress) {
      if (guiding) {
        reject(
          isLightUpTutorialOffStepMove(situation, boardState, action)
            ? "off-step"
            : "recall",
        );
      }
      return;
    }
    const placement = next.boardState.placements[action.cellIndex] ?? null;
    operationIdRef.current += 1;
    setOperation({
      id: operationIdRef.current,
      type: getLightUpOperationType(placement),
      cellIndex: action.cellIndex,
    });
    if (next.stepIndex !== progress.stepIndex) {
      setFinishedStep({ progress: next, previous: progress });
    }
    setRejection(null);
    setProgress(next);
  }

  function handleCycleCell(
    cellIndex: number,
    direction: LightUpCycleDirection,
  ): void {
    perform({ type: "cycle", cellIndex, direction });
  }

  function handlePlaceCell(
    cellIndex: number,
    placement: LightUpPlacement,
  ): void {
    perform({ type: "place", cellIndex, placement });
  }

  function restart(): void {
    setRejection(null);
    setIdleProgress(null);
    setHintRequestedProgress(null);
    setFinishedStep(null);
    setLingerEndedProgress(null);
    setOperation(null);
    setProgress(startTutorial(lightUpTutorial));
  }

  // ゴールはもう見せたので、入口を通さずに最初の手順から始める。
  function handleRestart(): void {
    restart();
    setProgress(finishTutorialIntro);
  }

  // 終えたかどうかは残さないので、閉じたら次に開いたとき入口から始まるようにする。
  function handleClose(): void {
    restart();
    onClose();
  }

  function handleStartPlay(): void {
    restart();
    playStart?.onStart();
  }

  /**
   * 覆いから抜くマス。見せる物が無ければ `null` で、覆わない。
   * - 手を引く間は、印の候補と、その手を決める物（決め手）のマスを抜く。
   * - ルールに合わないところは、どこが当たっているかを読めるよう抜く。
   * - 手がかりを求められたら、示すマスと決め手を抜く。
   */
  function getSpotlitCellIndices(): number[] | null {
    if (!playing) {
      return null;
    }
    const stepReasons =
      shownStep && shownStep.reasonCellIndices.length > 0
        ? [...shownStep.markedCellIndices, ...shownStep.reasonCellIndices]
        : [];
    const hintCells =
      hint && hint.reasonCellIndices.length > 0
        ? [hint.cellIndex, ...hint.reasonCellIndices]
        : [];
    const violating = progress.violated
      ? listLightUpTutorialViolatingCellIndices(situation, boardState)
      : [];
    const cellIndices = [
      ...new Set([...stepReasons, ...hintCells, ...violating]),
    ];
    return cellIndices.length === 0 ? null : cellIndices;
  }
  const spotlitCellIndices = getSpotlitCellIndices();

  function renderCellOverlays(): Map<number, ReactNode> {
    const overlays = new Map<number, ReactNode>();
    const fitted =
      boardState.lastMove?.fitsStep === true ? boardState.lastMove : null;
    const cellIndices = new Set([
      ...cueCellIndices,
      ...(spotlitCellIndices ?? []),
      ...(fitted ? [fitted.cellIndex] : []),
    ]);
    for (const cellIndex of cellIndices) {
      const ground = getCueGround(cellViews[cellIndex]);
      const cued = cueCellIndices.includes(cellIndex);
      overlays.set(
        cellIndex,
        <>
          <TutorialSpotlight
            active={spotlitCellIndices?.includes(cellIndex) ?? false}
            className="inset-0"
          />
          {fitted?.cellIndex === cellIndex && (
            <span
              aria-hidden="true"
              data-cell-cue="fitted"
              className="pointer-events-none absolute inset-1"
            >
              <TutorialCue
                kind="acknowledgement"
                id={boardState.moveCount}
                ground={ground}
              />
            </span>
          )}
          {cued && (
            <span
              aria-hidden="true"
              data-cell-cue="hint"
              className="pointer-events-none absolute inset-1"
            >
              {pointed ? (
                <TutorialCue
                  kind="pointer"
                  placement="center"
                  recallId={recallId}
                  ground={ground}
                />
              ) : (
                <TutorialCue kind="mark" recallId={recallId} ground={ground} />
              )}
            </span>
          )}
        </>,
      );
    }
    return overlays;
  }

  function renderBoard({
    scene,
    playing: introPlaying,
    onSceneEnd,
  }: TutorialStageBoardIntro) {
    return (
      <div className="aspect-square w-[min(100cqw,100cqh,28rem)] p-2">
        <LightUpClearAnimation
          active={progress.phase === "solved"}
          stepCount={clearStepCount}
          onComplete={handleClearAnimationComplete}
        >
          <TutorialCrossFadeIntroScene
            scene={scene}
            playing={introPlaying}
            onSceneEnd={onSceneEnd}
          >
            {(showsGoal) => (
              <LightUpBoard
                size={LIGHT_UP_TUTORIAL_BOARD_SIZE}
                cells={showsGoal ? goalCellViews : cellViews}
                operation={showsGoal ? null : operation}
                completed={
                  showsGoal ||
                  progress.phase === "solved" ||
                  progress.phase === "completed"
                }
                interactionDisabled={progress.phase !== "playing"}
                cellOverlays={
                  // 完成の波と完成した盤面に、最後の手の合図を残さない。
                  showsGoal || scene !== null || !playing
                    ? undefined
                    : renderCellOverlays()
                }
                spotlightArea={scene === null && spotlitCellIndices !== null}
                onCycleCell={handleCycleCell}
                onPlaceCell={handlePlaceCell}
              />
            )}
          </TutorialCrossFadeIntroScene>
        </LightUpClearAnimation>
      </div>
    );
  }

  const finish: TutorialFinish = playStart
    ? {
        entry: "home",
        difficulty: playStart.difficulty,
        onStartPlay: handleStartPlay,
      }
    : { entry: "play", onReturnToPlay: handleClose };

  // 手順を終えた手の結果を見せる間は、終えた手順の一言を出す。その手の前に残っていた違反は、もう直っている。
  const baseMessage =
    lingering && shownStep
      ? shownStep.message
      : getTutorialMessage(lightUpTutorial, progress, {
          entry: finish.entry,
          violationSettled: true,
        });
  const offStepMessage =
    rejection?.kind === "off-step" &&
    rejection.progress === progress &&
    !progress.violated
      ? (situation.step?.offStepMessage ?? null)
      : null;
  const message: TutorialMessage =
    offStepMessage ?? hint?.message ?? baseMessage;

  return (
    <TutorialOverlay
      presentation="stage"
      open={open}
      title={LIGHT_UP_DISPLAY_NAME}
      pictogramSvg={pictogramSvg}
      background={<LightUpGround />}
      intro={lightUpTutorial.intro}
      recap={lightUpTutorial.rules.map((rule) => rule.label)}
      message={message}
      phase={progress.phase}
      spotlighting={spotlitCellIndices !== null}
      progress={
        playing || progress.phase === "intro"
          ? getLightUpTutorialProgressRatio(boardState)
          : 1
      }
      progressStepCount={LIGHT_UP_TUTORIAL_PROGRESS_STEP_COUNT}
      finish={finish}
      renderBoard={renderBoard}
      onIntroEnd={handleIntroEnd}
      onRestart={handleRestart}
      renderHowToPlayDialog={(control) => (
        <LightUpHowToPlayDialog {...control} />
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

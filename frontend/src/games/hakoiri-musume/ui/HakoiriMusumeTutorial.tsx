import {
  type PointerEvent as ReactPointerEvent,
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
import { HAKOIRI_MUSUME_DISPLAY_NAME } from "@/games/hakoiri-musume/display-name";
import type { HakoiriMusumeStepNotice } from "@/games/hakoiri-musume/play/use-hakoiri-musume-play";
import { hakoiriMusumeClassicLayout } from "@/games/hakoiri-musume/puzzle/classic-board";
import type { HakoiriMusumeDirection } from "@/games/hakoiri-musume/puzzle/rules";
import {
  acceptsHakoiriMusumeTutorialPiece,
  describeHakoiriMusumeTutorialHint,
  describeHakoiriMusumeTutorialStep,
  describeHakoiriMusumeTutorialStray,
  findHakoiriMusumeTutorialNextHand,
  findHakoiriMusumeTutorialPointedHand,
  HAKOIRI_MUSUME_TUTORIAL_PROGRESS_STEP_COUNT,
  type HakoiriMusumeTutorialAction,
  type HakoiriMusumeTutorialBoardState,
  type HakoiriMusumeTutorialHand,
  type HakoiriMusumeTutorialRuleId,
  type HakoiriMusumeTutorialStep,
  hakoiriMusumeTutorial,
  listHakoiriMusumeTutorialFocusPieces,
} from "@/games/hakoiri-musume/tutorial/tutorial";
import { getBoxExtent } from "@/games/hakoiri-musume/ui/board/board-geometry";
import { HakoiriMusumeBoard } from "@/games/hakoiri-musume/ui/board/HakoiriMusumeBoard";
import type {
  HakoiriMusumePieceCue,
  HakoiriMusumeTargetCue,
} from "@/games/hakoiri-musume/ui/board/piece-cue";
import { HakoiriMusumeGround } from "@/games/hakoiri-musume/ui/HakoiriMusumeGround";
import { HakoiriMusumeHowToPlayDialog } from "@/games/hakoiri-musume/ui/HakoiriMusumeHowToPlayDialog";
import { hakoiriMusumeGroundDesign } from "@/games/hakoiri-musume/ui/hakoiri-musume-ground-design";
import { hakoiriMusumePictogram } from "@/games/hakoiri-musume/ui/hakoiri-musume-pictogram";
import { useHakoiriMusumeSoundEffects } from "@/games/hakoiri-musume/ui/use-hakoiri-musume-sound-effects";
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

type HakoiriMusumeTutorialProgress = TutorialProgress<
  HakoiriMusumeTutorialRuleId,
  HakoiriMusumeTutorialBoardState
>;

type HakoiriMusumeTutorialProps = {
  open: boolean;
  /** ゲームのホームから開いたときに渡す。渡さなければ、プレイ中に開いたとして、閉じてプレイに戻る操作を出す。 */
  playStart?: TutorialPlayStart;
  initialProgress?: HakoiriMusumeTutorialProgress;
  onClose: () => void;
};

/** 手順を終えた手の結果を見届けてから、次の手順の一言と印へ替えるまでの間。 */
const STEP_RESULT_HOLD_MS = 900;

/** 印を付けず駒を選ばせる手順で、手が止まってから次に動かす駒を示すまでの間。 */
const SEARCH_IDLE_CUE_DELAY_MS = 8000;

const goalPieces = hakoiriMusumeTutorial.goal().puzzle.pieces;

const boxExtent = getBoxExtent(hakoiriMusumeClassicLayout);

const pieceIndices = [...goalPieces.keys()];

/** 娘が出口から抜けていく間を、本番のプレイ画面のクリア演出の間と同じにする。 */
const soundProgresses = {
  intro: "playing",
  playing: "playing",
  solved: "clearing",
  completed: "result",
} as const satisfies Record<TutorialPhase, GameProgress>;

function getStepCues(
  step: HakoiriMusumeTutorialStep,
  recallId: number | null,
): {
  cues: HakoiriMusumePieceCue[];
  targetCue: HakoiriMusumeTargetCue | null;
} {
  const { pieceIndex, guidance, goalCells } = step;
  const pointer = { pieceIndex, kind: "pointer", recallId } as const;
  switch (guidance) {
    case "swipe":
      return {
        cues: [{ ...pointer, swipe: "up", outlined: true }],
        targetCue: null,
      };
    case "target":
      return {
        cues: [{ ...pointer, outlined: false }],
        targetCue: { cell: goalCells[0]!, recallId },
      };
    case "piece":
      return { cues: [{ ...pointer, outlined: true }], targetCue: null };
    case "none":
      return { cues: [], targetCue: null };
  }
}

export function HakoiriMusumeTutorial({
  open,
  playStart,
  initialProgress,
  onClose,
}: HakoiriMusumeTutorialProps) {
  const [progress, setProgress] = useState<HakoiriMusumeTutorialProgress>(
    () => initialProgress ?? startTutorial(hakoiriMusumeTutorial),
  );
  // 1回の描画の間に続けて届く指の動きも、直前の動きの後の進行へ当てるため、描画を待たずに読める写しを持つ。
  const progressRef = useRef(progress);
  // 抜けていった娘の姿は駒に書き残るので、やり直すたびに盤面を作り直す。
  const [boardKey, setBoardKey] = useState(0);
  const [stepNotice, setStepNotice] = useState<HakoiriMusumeStepNotice | null>(
    null,
  );
  // 効果音は同じ `id` の知らせで一度しか鳴らないので、やり直しても前の回と重ならない `id` を振る。
  const noticeIdRef = useRef(0);
  const [steppedHold, setSteppedHold] = useState<{
    progress: HakoiriMusumeTutorialProgress;
    before: HakoiriMusumeTutorialProgress;
  } | null>(null);
  const [idleProgress, setIdleProgress] =
    useState<HakoiriMusumeTutorialProgress | null>(null);
  const [requestedHint, setRequestedHint] = useState<{
    progress: HakoiriMusumeTutorialProgress;
    hand: HakoiriMusumeTutorialHand;
  } | null>(null);
  const [recall, setRecall] = useState<{
    progress: HakoiriMusumeTutorialProgress;
    id: number;
  } | null>(null);
  /** 指で駒をつかんでいる間の、駒が動いたか・ふさがれたことを一言で返したか。 */
  const pressRef = useRef<{
    pointerId: number;
    moved: boolean;
    answered: boolean;
  } | null>(null);

  const playing = progress.phase === "playing";
  const { boardState } = progress;
  const situation = getTutorialSituation(hakoiriMusumeTutorial, progress);
  const { step } = situation;
  const guiding = step !== null;
  const heldBefore =
    steppedHold?.progress === progress ? steppedHold.before : null;
  const holding = heldBefore !== null;
  const shownProgress = heldBefore
    ? { ...heldBefore, violated: false }
    : progress;
  const shownSituation = getTutorialSituation(
    hakoiriMusumeTutorial,
    shownProgress,
  );
  const recallId = recall?.progress === progress ? recall.id : null;
  const searching = playing && !holding && step?.guidance === "none";
  const requestedHand =
    requestedHint?.progress === progress ? requestedHint.hand : null;
  const shownHand =
    requestedHand ??
    (searching
      ? idleProgress === progress
        ? findHakoiriMusumeTutorialNextHand(situation, boardState)
        : findHakoiriMusumeTutorialPointedHand(situation, boardState)
      : null);
  const grabbablePieceIndices = pieceIndices.filter((pieceIndex) =>
    acceptsHakoiriMusumeTutorialPiece(situation, pieceIndex),
  );

  useHakoiriMusumeSoundEffects(
    stepNotice,
    soundProgresses[progress.phase],
    hakoiriMusumeClassicLayout.goals.length,
  );

  useEffect(() => {
    if (!open || steppedHold === null) {
      return;
    }
    const timer = window.setTimeout(
      () => setSteppedHold(null),
      STEP_RESULT_HOLD_MS,
    );
    return () => window.clearTimeout(timer);
  }, [open, steppedHold]);

  useEffect(() => {
    if (!open || !searching) {
      return;
    }
    const timer = window.setTimeout(
      () => setIdleProgress(progress),
      SEARCH_IDLE_CUE_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [open, searching, progress]);

  const changeProgress = useCallback((next: HakoiriMusumeTutorialProgress) => {
    progressRef.current = next;
    setProgress(next);
  }, []);

  const handleClearAnimationComplete = useCallback(() => {
    changeProgress(completeTutorial(progressRef.current));
  }, [changeProgress]);

  function handleIntroEnd(): void {
    changeProgress(finishTutorialIntro(progressRef.current));
  }

  function recallCue(): void {
    setRecall((current) => ({
      progress,
      id: current?.progress === progress ? current.id + 1 : 0,
    }));
  }

  function handleGrabPiece(pointerId: number): void {
    pressRef.current = { pointerId, moved: false, answered: false };
  }

  /** 盤面が駒をつかんだ押しは、離すまでの動きに応える。盤面が先に受けるので、つかんだかは `pressRef` で分かる。 */
  function handlePointerDown(): void {
    if (!playing) {
      return;
    }
    setSteppedHold(null);
    // 次の手順の印は、この押しで初めて出るので、触り違えたとはみなさない。
    if (pressRef.current === null && guiding && !holding) {
      recallCue();
    }
  }

  /** 駒を押しただけで離したときなど、駒が動かず、ふさがれたことも返していなければ、何をするかを言って応える。 */
  function handlePointerEnd(event: ReactPointerEvent<HTMLDivElement>): void {
    const press = pressRef.current;
    if (press?.pointerId !== event.pointerId) {
      return;
    }
    pressRef.current = null;
    if (!press.moved && !press.answered) {
      recallCue();
    }
  }

  function perform(actions: readonly HakoiriMusumeTutorialAction[]): void {
    const before = progressRef.current;
    let current = before;
    let movedFrom: number | null = null;
    let cellCount = 0;
    for (const action of actions) {
      const next = performTutorialAction(
        hakoiriMusumeTutorial,
        current,
        action,
      );
      if (next === current) {
        break;
      }
      const { lastMove } = next.boardState;
      if (lastMove?.type === "moved") {
        movedFrom ??= lastMove.from;
        cellCount += 1;
      }
      const stepped = next.stepIndex !== current.stepIndex;
      current = next;
      // 1つの手順で動かすのは、その手順の着く所までにする。
      if (stepped) {
        break;
      }
    }
    if (current === before) {
      if (guiding && pressRef.current === null) {
        recallCue();
      }
      return;
    }
    changeProgress(current);
    setSteppedHold(
      current.stepIndex === before.stepIndex || current.phase !== "playing"
        ? null
        : { progress: current, before },
    );
    if (pressRef.current) {
      pressRef.current =
        cellCount > 0
          ? { ...pressRef.current, moved: true }
          : { ...pressRef.current, answered: true };
    }
    const pieceIndex = current.boardState.lastMove?.pieceIndex;
    if (movedFrom === null || pieceIndex === undefined) {
      return;
    }
    const piece = current.boardState.puzzle.pieces[pieceIndex]!;
    noticeIdRef.current += 1;
    setStepNotice({
      id: noticeIdRef.current,
      pieceIndex,
      target: piece.target,
      from: movedFrom,
      to: piece.cell,
      cellCount,
    });
  }

  function handleMovePiece(
    pieceIndex: number,
    directions: readonly HakoiriMusumeDirection[],
  ): void {
    perform(
      directions.map((direction) => ({ type: "move", pieceIndex, direction })),
    );
  }

  /** 動かした駒の先まで指が進んだだけのときは、動かそうとしてふさがれたとはみなさない。 */
  function handlePushBlocked(
    pieceIndex: number,
    direction: HakoiriMusumeDirection,
  ): void {
    if (!pressRef.current?.moved) {
      perform([{ type: "push", pieceIndex, direction }]);
    }
  }

  function handleRequestHint(): void {
    const hand = findHakoiriMusumeTutorialNextHand(situation, boardState);
    setRecall(null);
    setRequestedHint(hand && { progress, hand });
  }

  function reset(): void {
    pressRef.current = null;
    setSteppedHold(null);
    setIdleProgress(null);
    setRequestedHint(null);
    setRecall(null);
    setStepNotice(null);
    setBoardKey((key) => key + 1);
    changeProgress(startTutorial(hakoiriMusumeTutorial));
  }

  function handleRestart(): void {
    reset();
    changeProgress(finishTutorialIntro(progressRef.current));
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

  function getMessage(): TutorialMessage {
    if (playing && recallId !== null) {
      return describeHakoiriMusumeTutorialStray(situation);
    }
    if (requestedHand) {
      return describeHakoiriMusumeTutorialHint(boardState, requestedHand);
    }
    if (shownSituation.step && !shownProgress.violated) {
      return describeHakoiriMusumeTutorialStep(
        shownSituation,
        shownProgress.boardState,
      );
    }
    return getTutorialMessage(hakoiriMusumeTutorial, shownProgress, {
      entry: finish.entry,
      // ふさがれた向きへ動かそうとしたときだけの違反なので、一瞬だけ違反になる途中の状態は無い。
      violationSettled: true,
    });
  }

  function getCues(): ReturnType<typeof getStepCues> {
    if (!playing) {
      return { cues: [], targetCue: null };
    }
    if (heldBefore) {
      const pieceIndex = boardState.lastMove?.pieceIndex;
      return {
        cues:
          pieceIndex === undefined
            ? []
            : [{ pieceIndex, kind: "acknowledgement", id: progress.stepIndex }],
        targetCue: null,
      };
    }
    if (shownHand) {
      return {
        cues: [
          {
            pieceIndex: shownHand.pieceIndex,
            kind: "pointer",
            swipe: shownHand.directions[0],
            outlined: true,
            recallId: null,
          },
        ],
        targetCue: null,
      };
    }
    return step ? getStepCues(step, recallId) : { cues: [], targetCue: null };
  }

  function getSpotlitPieceIndices(): number[] {
    const focused = playing
      ? listHakoiriMusumeTutorialFocusPieces(
          shownSituation,
          shownProgress.boardState,
        )
      : [];
    return focused.length > 0 && shownHand
      ? [...new Set([...focused, shownHand.pieceIndex])]
      : focused;
  }

  const { cues, targetCue } = getCues();
  const spotlitPieceIndices = getSpotlitPieceIndices();

  function renderBoard({
    scene,
    playing: scenePlaying,
    onSceneEnd,
  }: TutorialStageBoardIntro) {
    return (
      // 押された所を見て印へ目を向けさせるだけで、操作は盤面が受ける。
      <div
        className="flex size-full items-center justify-center py-3"
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
      >
        <div
          style={{
            width: `min(100cqw, min(100cqh - 1.5rem, 44rem) * ${boxExtent.width / boxExtent.height})`,
          }}
        >
          <TutorialCrossFadeIntroScene
            scene={scene}
            playing={scenePlaying}
            onSceneEnd={onSceneEnd}
          >
            {(showsGoal) => (
              <HakoiriMusumeBoard
                key={showsGoal ? "goal" : boardKey}
                layout={hakoiriMusumeClassicLayout}
                pieces={showsGoal ? goalPieces : boardState.puzzle.pieces}
                interactionDisabled={!playing || showsGoal || scene !== null}
                // 演出を終えた後も止めずにおき、抜けていった娘を箱の外に残す。
                clearing={
                  !showsGoal &&
                  (progress.phase === "solved" ||
                    progress.phase === "completed")
                }
                cues={showsGoal ? [] : cues}
                targetCue={showsGoal ? null : targetCue}
                spotlitPieceIndices={showsGoal ? [] : spotlitPieceIndices}
                grabbablePieceIndices={grabbablePieceIndices}
                onMovePiece={handleMovePiece}
                onGrabPiece={handleGrabPiece}
                onPushBlocked={handlePushBlocked}
                onClearAnimationComplete={handleClearAnimationComplete}
              />
            )}
          </TutorialCrossFadeIntroScene>
        </div>
      </div>
    );
  }

  return (
    <TutorialOverlay
      presentation="stage"
      open={open}
      title={HAKOIRI_MUSUME_DISPLAY_NAME}
      pictogram={hakoiriMusumePictogram}
      background={<HakoiriMusumeGround />}
      groundDesign={hakoiriMusumeGroundDesign}
      intro={hakoiriMusumeTutorial.intro}
      recap={hakoiriMusumeTutorial.rules.map(({ label }) => label)}
      message={getMessage()}
      phase={progress.phase}
      spotlighting={spotlitPieceIndices.length > 0}
      progress={
        progress.phase === "solved" || progress.phase === "completed"
          ? 1
          : shownProgress.stepIndex /
            HAKOIRI_MUSUME_TUTORIAL_PROGRESS_STEP_COUNT
      }
      progressStepCount={HAKOIRI_MUSUME_TUTORIAL_PROGRESS_STEP_COUNT}
      finish={finish}
      renderBoard={renderBoard}
      onIntroEnd={handleIntroEnd}
      onRestart={handleRestart}
      renderHowToPlayDialog={(control) => (
        <HakoiriMusumeHowToPlayDialog {...control} />
      )}
      onRequestHint={
        playing && !guiding && !holding && requestedHand === null
          ? handleRequestHint
          : null
      }
      onClose={handleClose}
    />
  );
}

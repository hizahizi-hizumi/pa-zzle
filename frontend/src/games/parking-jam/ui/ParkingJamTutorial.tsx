import {
  useCallback,
  useDeferredValue,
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
import { PARKING_JAM_DISPLAY_NAME } from "@/games/parking-jam/display-name";
import type { ParkingJamOperation } from "@/games/parking-jam/play/use-parking-jam-play";
import type {
  ParkingJamDirection,
  ParkingJamVehicleId,
} from "@/games/parking-jam/puzzle/board";
import {
  describeParkingJamTutorialHint,
  findParkingJamTutorialDecider,
  findParkingJamTutorialHint,
  getParkingJamTutorialProgressRatio,
  getParkingJamTutorialStepMove,
  listParkingJamTutorialSolution,
  listParkingJamTutorialStepContacts,
  PARKING_JAM_TUTORIAL_BOARD,
  PARKING_JAM_TUTORIAL_PROGRESS_STEP_COUNT,
  type ParkingJamTutorialBoardState,
  type ParkingJamTutorialContactedMove,
  type ParkingJamTutorialRuleId,
  parkingJamTutorial,
} from "@/games/parking-jam/tutorial/tutorial";
import {
  PARKING_JAM_CLEARED_FLOOR_MS,
  PARKING_JAM_EXIT_MS,
  ParkingJamBoard,
  type ParkingJamDeparture,
} from "@/games/parking-jam/ui/board/ParkingJamBoard";
import { ParkingJamGround } from "@/games/parking-jam/ui/ParkingJamGround";
import { ParkingJamHowToPlayDialog } from "@/games/parking-jam/ui/ParkingJamHowToPlayDialog";
import {
  ParkingJamTutorialBoardFocus,
  type ParkingJamTutorialFocusTarget,
  type ParkingJamTutorialMark,
} from "@/games/parking-jam/ui/ParkingJamTutorial/ParkingJamTutorialBoardFocus";
import { ParkingJamTutorialGoalScene } from "@/games/parking-jam/ui/ParkingJamTutorial/ParkingJamTutorialGoalScene";
import { parkingJamGroundDesign } from "@/games/parking-jam/ui/parking-jam-ground-design";
import { parkingJamPictogram } from "@/games/parking-jam/ui/parking-jam-pictogram";
import { useParkingJamSoundEffects } from "@/games/parking-jam/ui/use-parking-jam-sound-effects";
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
import { prefersReducedMotion } from "@/lib/motion";

type ParkingJamTutorialProgress = TutorialProgress<
  ParkingJamTutorialRuleId,
  ParkingJamTutorialBoardState
>;

type ParkingJamTutorialProps = {
  open: boolean;
  playStart?: TutorialPlayStart;
  initialProgress?: ParkingJamTutorialProgress;
  onClose: () => void;
};

type BoardFocus = {
  spotlights: ParkingJamTutorialFocusTarget[];
  mark: ParkingJamTutorialMark | null;
};

const noFocus: BoardFocus = { spotlights: [], mark: null };

const EXIT_STEP_HOLD_MS = PARKING_JAM_EXIT_MS + 180;

// 入口のゴールの場面で、盤面が見えきってから車を動かす。
const DEPARTURE_START_MS = 900;
const DEPARTURE_INTERVAL_MS = 300;

const goalDepartures: readonly ParkingJamDeparture[] =
  listParkingJamTutorialSolution().map((move, index) => ({
    ...move,
    delayMs: DEPARTURE_START_MS + index * DEPARTURE_INTERVAL_MS,
  }));

const GOAL_SCENE_MS =
  DEPARTURE_START_MS +
  (goalDepartures.length - 1) * DEPARTURE_INTERVAL_MS +
  PARKING_JAM_EXIT_MS +
  PARKING_JAM_CLEARED_FLOOR_MS;

const goalState = parkingJamTutorial.goal().puzzle;

const soundProgresses = {
  intro: "playing",
  playing: "playing",
  solved: "clearing",
  completed: "result",
} as const satisfies Record<TutorialPhase, GameProgress>;

function createOperation(
  { lastMove }: ParkingJamTutorialBoardState,
  id: number,
): ParkingJamOperation | null {
  return lastMove
    ? {
        id,
        type: lastMove.type,
        vehicleId: lastMove.vehicleId,
        direction: lastMove.direction,
      }
    : null;
}

function listContactedMoveTargets({
  move,
  contact,
}: ParkingJamTutorialContactedMove): ParkingJamTutorialFocusTarget[] {
  const vehicle: ParkingJamTutorialFocusTarget = {
    kind: "vehicle",
    vehicleId: move.vehicleId,
  };
  const { blocker } = contact;
  switch (blocker.kind) {
    case "vehicle":
      return [vehicle, { kind: "vehicle", vehicleId: blocker.vehicleId }];
    case "fixed-area":
      return [vehicle, { kind: "fixed-area", cell: blocker.cell }];
    case "wall":
      return [vehicle, { kind: "curb", move }];
  }
}

export function ParkingJamTutorial({
  open,
  playStart,
  initialProgress,
  onClose,
}: ParkingJamTutorialProps) {
  const [progress, setProgress] = useState<ParkingJamTutorialProgress>(
    () => initialProgress ?? startTutorial(parkingJamTutorial),
  );
  const [operation, setOperation] = useState<ParkingJamOperation | null>(null);
  const [selectedVehicleId, setSelectedVehicleId] =
    useState<ParkingJamVehicleId | null>(null);
  const [hintRequestedProgress, setHintRequestedProgress] =
    useState<ParkingJamTutorialProgress | null>(null);
  const [recall, setRecall] = useState<{
    progress: ParkingJamTutorialProgress;
    id: number;
  } | null>(null);
  // 操作の `id` は、もう一度始めても前の手と重ならないよう、開いている間通して数える。
  const operationIdRef = useRef(0);
  const [steppedHold, setSteppedHold] = useState<{
    progress: ParkingJamTutorialProgress;
    before: ParkingJamTutorialProgress;
  } | null>(null);
  const holdTimerRef = useRef<number | undefined>(undefined);
  const situation = getTutorialSituation(parkingJamTutorial, progress);
  const guiding = situation.step !== null;
  const { boardState } = progress;
  const playing = progress.phase === "playing";
  const holdingStep = steppedHold?.progress === progress;
  const recallId = recall?.progress === progress ? recall.id : null;
  const shownProgress =
    holdingStep && steppedHold
      ? { ...steppedHold.before, violated: false }
      : progress;
  const hintRequestable = playing && !guiding && !holdingStep;
  const hint =
    hintRequestable && hintRequestedProgress === progress
      ? findParkingJamTutorialHint(boardState)
      : null;
  const stepMove = getParkingJamTutorialStepMove(situation);
  const stepVehicleId = stepMove?.vehicleId ?? null;
  const markTarget =
    !playing || holdingStep
      ? null
      : guiding
        ? stepMove && {
            vehicleId: stepMove.vehicleId,
            swipe: stepMove.direction,
          }
        : hint && { vehicleId: hint.vehicleId, swipe: null };

  useParkingJamSoundEffects(operation, soundProgresses[progress.phase]);

  useEffect(() => {
    return () => window.clearTimeout(holdTimerRef.current);
  }, []);

  const handleClearAnimationComplete = useCallback(() => {
    setProgress(completeTutorial);
  }, []);

  function handleIntroEnd(): void {
    setProgress(finishTutorialIntro);
  }

  function handleRequestHint(): void {
    setHintRequestedProgress(progress);
  }

  // 本番なら出られる手もあるので、手順外の操作は違反として扱わない。
  function rejectsOffStepVehicle(vehicleId: ParkingJamVehicleId): boolean {
    if (!guiding || vehicleId === stepVehicleId) {
      return false;
    }
    setRecall((current) => ({
      progress,
      id: current?.progress === progress ? current.id + 1 : 0,
    }));
    return true;
  }

  function handleSelectVehicle(vehicleId: ParkingJamVehicleId): void {
    if (!playing || holdingStep || rejectsOffStepVehicle(vehicleId)) {
      return;
    }
    setSelectedVehicleId((current) =>
      current === vehicleId ? null : vehicleId,
    );
  }

  function handleMove(
    vehicleId: ParkingJamVehicleId,
    direction: ParkingJamDirection,
  ): void {
    if (holdingStep) {
      return;
    }
    const next = performTutorialAction(parkingJamTutorial, progress, {
      vehicleId,
      direction,
    });
    if (next === progress) {
      rejectsOffStepVehicle(vehicleId);
      return;
    }
    setProgress(next);
    operationIdRef.current += 1;
    setOperation(createOperation(next.boardState, operationIdRef.current));
    const stepped = next.stepIndex !== progress.stepIndex;
    if (stepped || next.boardState.lastMove?.type === "exited") {
      setSelectedVehicleId(null);
    }
    window.clearTimeout(holdTimerRef.current);
    setSteppedHold(stepped ? { progress: next, before: progress } : null);
    if (stepped) {
      holdTimerRef.current = window.setTimeout(
        () => setSteppedHold(null),
        prefersReducedMotion() ? 0 : EXIT_STEP_HOLD_MS,
      );
    }
  }

  function restart(): void {
    window.clearTimeout(holdTimerRef.current);
    setHintRequestedProgress(null);
    setRecall(null);
    setSteppedHold(null);
    setOperation(null);
    setSelectedVehicleId(null);
    setProgress(startTutorial(parkingJamTutorial));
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
    if (progress.phase === "solved") {
      return parkingJamTutorial.freePlay;
    }
    if (hint) {
      return describeParkingJamTutorialHint(hint);
    }
    if (recallId !== null) {
      return situation.step?.message ?? parkingJamTutorial.freePlay;
    }
    return getTutorialMessage(parkingJamTutorial, shownProgress, {
      entry: finish.entry,
      // 1回のスワイプで決まる手なので、一瞬だけ違反になる途中の状態は無い。
      violationSettled: true,
    });
  }

  function getSpotlights(): ParkingJamTutorialFocusTarget[] {
    if (hint?.clearedMove) {
      return [
        { kind: "vehicle", vehicleId: hint.vehicleId },
        ...listContactedMoveTargets(hint.clearedMove),
      ];
    }
    const { lastMove } = boardState;
    const blockedTargets =
      lastMove?.type === "blocked"
        ? listContactedMoveTargets({
            move: lastMove,
            contact: lastMove.contact,
          })
        : [];
    const { step } = situation;
    if (step === null) {
      if (hint || !progress.violated || lastMove?.type !== "blocked") {
        return [];
      }
      const fixVehicleIds =
        lastMove.fix?.kind === "clear" ? lastMove.fix.vehicleIds : [];
      return [
        ...blockedTargets,
        ...fixVehicleIds.map(
          (vehicleId): ParkingJamTutorialFocusTarget => ({
            kind: "vehicle",
            vehicleId,
          }),
        ),
      ];
    }
    const decider = findParkingJamTutorialDecider(situation, boardState);
    if (decider === null) {
      return [];
    }
    return [
      { kind: "vehicle", vehicleId: step.vehicleId },
      ...listContactedMoveTargets(decider),
      ...listParkingJamTutorialStepContacts(situation, boardState).flatMap(
        listContactedMoveTargets,
      ),
      ...blockedTargets,
    ];
  }

  // 覆いは走る車より手前にしか出せず、車の一部だけが暗くなるので、車が出ていく間は覆わない。
  const spotlights = playing && !holdingStep ? getSpotlights() : [];
  // 覆いは、消えていく間も最後に抜いた所を残す。走り出した車の跡が残らないよう、抜く所の無い覆いに描き直してから消す。
  const settledHoldingStep = useDeferredValue(holdingStep);
  const clearingSpotlights = holdingStep && !settledHoldingStep;

  function getBoardFocus(): BoardFocus {
    return {
      spotlights,
      mark: markTarget && { ...markTarget, recallId },
    };
  }

  function renderParkingJamBoard(
    showsGoal: boolean,
    departing: boolean,
    { spotlights: shownSpotlights, mark }: BoardFocus,
    solving: boolean,
  ) {
    return (
      <div className="flex size-full items-center justify-center">
        <ParkingJamTutorialBoardFocus
          board={PARKING_JAM_TUTORIAL_BOARD}
          spotlights={shownSpotlights}
          mark={mark}
        >
          <ParkingJamBoard
            board={PARKING_JAM_TUTORIAL_BOARD}
            state={showsGoal ? goalState : boardState.puzzle}
            selectedVehicleId={solving ? selectedVehicleId : null}
            operation={solving ? operation : null}
            departures={departing ? goalDepartures : []}
            interactionDisabled={!playing || !solving}
            clearing={
              progress.phase === "solved" || progress.phase === "completed"
            }
            onSelectVehicle={handleSelectVehicle}
            onMove={handleMove}
            onClearAnimationComplete={handleClearAnimationComplete}
          />
        </ParkingJamTutorialBoardFocus>
      </div>
    );
  }

  function renderBoard({
    scene,
    playing: scenePlaying,
    onSceneEnd,
  }: TutorialStageBoardIntro) {
    if (scene === "goal") {
      return (
        <ParkingJamTutorialGoalScene
          durationMs={GOAL_SCENE_MS}
          playing={scenePlaying}
          onSceneEnd={onSceneEnd}
        >
          {(departing) =>
            renderParkingJamBoard(true, departing, noFocus, false)
          }
        </ParkingJamTutorialGoalScene>
      );
    }
    const boardFocus = scene === null ? getBoardFocus() : noFocus;
    return (
      <TutorialCrossFadeIntroScene
        scene={scene}
        playing={scenePlaying}
        onSceneEnd={onSceneEnd}
      >
        {(showsGoal) =>
          renderParkingJamBoard(
            showsGoal,
            false,
            showsGoal ? noFocus : boardFocus,
            scene === null,
          )
        }
      </TutorialCrossFadeIntroScene>
    );
  }

  return (
    <TutorialOverlay
      presentation="stage"
      open={open}
      title={PARKING_JAM_DISPLAY_NAME}
      pictogram={parkingJamPictogram}
      background={<ParkingJamGround />}
      groundDesign={parkingJamGroundDesign}
      intro={parkingJamTutorial.intro}
      recap={parkingJamTutorial.rules.map((rule) => rule.label)}
      message={getMessage()}
      phase={progress.phase}
      spotlighting={spotlights.length > 0 || clearingSpotlights}
      progress={
        progress.phase === "solved" || progress.phase === "completed"
          ? 1
          : getParkingJamTutorialProgressRatio(boardState)
      }
      progressStepCount={PARKING_JAM_TUTORIAL_PROGRESS_STEP_COUNT}
      finish={finish}
      renderBoard={renderBoard}
      onIntroEnd={handleIntroEnd}
      onRestart={handleRestart}
      renderHowToPlayDialog={(control) => (
        <ParkingJamHowToPlayDialog {...control} />
      )}
      onRequestHint={
        hintRequestable && hint === null ? handleRequestHint : null
      }
      onClose={handleClose}
    />
  );
}

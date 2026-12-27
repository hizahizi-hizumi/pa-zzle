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
import { FLEET_PUZZLE_DISPLAY_NAME } from "@/games/fleet-puzzle/display-name";
import {
  createFleetPuzzleLineOperation,
  createFleetPuzzleStrokeEndOperation,
  createFleetPuzzleStrokeOperation,
  type FleetPuzzleOperation,
} from "@/games/fleet-puzzle/play/operation";
import {
  type FleetPuzzleLine,
  type FleetPuzzleMark,
  type FleetPuzzleMarks,
  type FleetPuzzlePlacedMark,
  fillFleetPuzzleBlanks,
  INITIAL_FLEET_PUZZLE_SELECTED_MARK,
} from "@/games/fleet-puzzle/puzzle/board";
import { createFleetPuzzleBoardView } from "@/games/fleet-puzzle/puzzle/board-view";
import {
  type FleetPuzzleStroke,
  previewFleetPuzzleStroke,
} from "@/games/fleet-puzzle/puzzle/transitions";
import {
  acceptsFleetPuzzleTutorialLinePress,
  FLEET_PUZZLE_TUTORIAL_PROGRESS_STEP_COUNT,
  type FleetPuzzleTutorialAction,
  type FleetPuzzleTutorialRuleId,
  findFleetPuzzleTutorialCuedLine,
  findFleetPuzzleTutorialFix,
  findFleetPuzzleTutorialHint,
  fleetPuzzleTutorial,
  fleetPuzzleTutorialBoard,
  getFleetPuzzleTutorialProgressRatio,
  listFleetPuzzleTutorialStepCells,
  showsFleetPuzzleTutorialMarkToggle,
} from "@/games/fleet-puzzle/tutorial/tutorial";
import { getClearStepCount } from "@/games/fleet-puzzle/ui/board/clear/clear-steps";
import { FleetPuzzleClearAnimation } from "@/games/fleet-puzzle/ui/board/clear/FleetPuzzleClearAnimation";
import { FleetPuzzleBoard } from "@/games/fleet-puzzle/ui/board/FleetPuzzleBoard";
import { createFleetPuzzleCompletion } from "@/games/fleet-puzzle/ui/board/fleet-puzzle-completion";
import { FleetPuzzleFleetList } from "@/games/fleet-puzzle/ui/FleetPuzzleFleetList";
import { FleetPuzzleGround } from "@/games/fleet-puzzle/ui/FleetPuzzleGround";
import { FleetPuzzleHowToPlayDialog } from "@/games/fleet-puzzle/ui/FleetPuzzleHowToPlayDialog";
import { FleetPuzzleMarkToggle } from "@/games/fleet-puzzle/ui/FleetPuzzleMarkToggle";
import { fleetPuzzleGroundDesign } from "@/games/fleet-puzzle/ui/fleet-puzzle-ground-design";
import { fleetPuzzlePictogram } from "@/games/fleet-puzzle/ui/fleet-puzzle-pictogram";
import { useFleetPuzzleSoundEffects } from "@/games/fleet-puzzle/ui/use-fleet-puzzle-sound-effects";
import type { GameProgress } from "@/games/play";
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
import { cn } from "@/lib/utils";

type FleetPuzzleTutorialProgress = TutorialProgress<
  FleetPuzzleTutorialRuleId,
  FleetPuzzleMarks
>;

type FleetPuzzleTutorialProps = {
  open: boolean;
  playStart?: TutorialPlayStart;
  initialProgress?: FleetPuzzleTutorialProgress;
  onClose: () => void;
};

/** 終えた手の結果を見せてから、次の一言と印へ替えるまでの時間。 */
const NEXT_STEP_CUE_DELAY_MS = 900;

/**
 * 完成で振り返りが出ると、見出しは先に上がり、盤面と船の一覧は後から縮む。
 * 一覧が見出しに重ならないよう、見出しより上へ収まるまで一覧を隠しておく時間。
 */
const FLEET_LIST_RETURN_DELAY_MS = 250;

const clearStepCount = getClearStepCount(fleetPuzzleTutorialBoard.fleet.length);

const soundProgressByPhase = {
  intro: "playing",
  playing: "playing",
  solved: "clearing",
  completed: "result",
} as const satisfies Record<TutorialPhase, GameProgress>;

/** 解き終えた見本の盤面。動かさずに見せる。 */
const goalCompletion = { blankCellIndices: [], originCellIndex: 0 } as const;

const goalMarks = fillFleetPuzzleBlanks(fleetPuzzleTutorial.goal());

const goalView = createFleetPuzzleBoardView(
  fleetPuzzleTutorialBoard,
  goalMarks,
);

/** `fix-pointer` は、決まりに反した船を、縁を隠さずに下から指す。 */
type FleetPuzzleTutorialCue =
  | "pointer"
  | "fix-pointer"
  | "mark"
  | "acknowledgement";

function renderCue(
  kind: FleetPuzzleTutorialCue,
  id: number | null,
  mark: FleetPuzzleMark,
) {
  const ground = mark === null ? "light" : "dark";
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-1">
      {kind === "acknowledgement" ? (
        <TutorialCue kind="acknowledgement" id={id ?? 0} ground={ground} />
      ) : kind === "mark" ? (
        <TutorialCue kind="mark" recallId={id} ground={ground} />
      ) : (
        <TutorialCue
          kind="pointer"
          placement={kind === "fix-pointer" ? "below" : "center"}
          outlined={kind !== "fix-pointer"}
          recallId={id}
          // 指はマスの下の明るい空白まで届くので、置いた物の上を指すときも、縁の見える色にする。
          ground="light"
        />
      )}
    </span>
  );
}

export function FleetPuzzleTutorial({
  open,
  playStart,
  initialProgress,
  onClose,
}: FleetPuzzleTutorialProps) {
  const [progress, setProgress] = useState<FleetPuzzleTutorialProgress>(
    () => initialProgress ?? startTutorial(fleetPuzzleTutorial),
  );
  const [selectedMark, setSelectedMark] = useState<FleetPuzzlePlacedMark>(
    INITIAL_FLEET_PUZZLE_SELECTED_MARK,
  );
  const [stroke, setStroke] = useState<FleetPuzzleStroke | null>(null);
  const [operation, setOperation] = useState<FleetPuzzleOperation | null>(null);
  const nextOperationId = useRef(0);
  const [hintedProgress, setHintedProgress] =
    useState<FleetPuzzleTutorialProgress | null>(null);
  // 終えた手の結果を見せる間は、一言と印も終えた手順のままにする。
  const [finishedStep, setFinishedStep] = useState<{
    progress: FleetPuzzleTutorialProgress;
    previous: FleetPuzzleTutorialProgress;
  } | null>(null);
  const [lingerEndedProgress, setLingerEndedProgress] =
    useState<FleetPuzzleTutorialProgress | null>(null);
  /** 印の無い所を押されて、印を濃くし直した回。 */
  const [recall, setRecall] = useState<{
    id: number;
    progress: FleetPuzzleTutorialProgress;
  } | null>(null);
  const nextRecallId = useRef(0);

  const { boardState: marks, phase, violated } = progress;
  const playing = phase === "playing";
  const lingering =
    playing &&
    finishedStep?.progress === progress &&
    lingerEndedProgress !== progress;
  const shownProgress =
    lingering && finishedStep ? finishedStep.previous : progress;
  const { step } = getTutorialSituation(fleetPuzzleTutorial, progress);
  const { earnedRuleIds } = shownProgress;
  const fix = playing && violated ? findFleetPuzzleTutorialFix(marks) : null;
  const hintRequestable = playing && step === null && !lingering && !violated;
  const hint =
    hintRequestable && hintedProgress === progress
      ? findFleetPuzzleTutorialHint(marks)
      : null;
  const pointed = fix ?? hint;
  const recallId = recall?.progress === progress ? recall.id : null;

  useFleetPuzzleSoundEffects(
    operation,
    soundProgressByPhase[phase],
    clearStepCount,
  );

  useEffect(() => {
    if (!lingering) {
      return;
    }
    const timer = window.setTimeout(
      () => setLingerEndedProgress(progress),
      NEXT_STEP_CUE_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [progress, lingering]);

  const handleClearAnimationComplete = useCallback(() => {
    setProgress(completeTutorial);
  }, []);

  function perform(
    action: FleetPuzzleTutorialAction,
  ): FleetPuzzleTutorialProgress {
    const next = performTutorialAction(fleetPuzzleTutorial, progress, action);
    if (next === progress) {
      if (step !== null) {
        setRecall({ id: nextRecallId.current++, progress });
      }
      return progress;
    }
    if (next.stepIndex !== progress.stepIndex) {
      setFinishedStep({ progress: next, previous: progress });
    }
    setProgress(next);
    return next;
  }

  function handleEndStroke(endedStroke: FleetPuzzleStroke): void {
    if (!playing) {
      setStroke(null);
      return;
    }
    const next = perform({ type: "stroke", stroke: endedStroke });
    const id = nextOperationId.current++;
    setStroke(null);
    setOperation(
      (current) =>
        createFleetPuzzleStrokeEndOperation(
          id,
          fleetPuzzleTutorialBoard,
          endedStroke,
          { start: marks, before: shownMarks, after: next.boardState },
        ) ?? current,
    );
  }

  function handleTraceStroke(nextStroke: FleetPuzzleStroke): void {
    // 手順が受け付けないなぞりは、指を離す前にも塗って見せない。
    const accepted =
      performTutorialAction(fleetPuzzleTutorial, progress, {
        type: "stroke",
        stroke: nextStroke,
      }) !== progress;
    if (!accepted) {
      setStroke(null);
      return;
    }
    const id = nextOperationId.current++;
    setStroke(nextStroke);
    setOperation(
      (current) =>
        createFleetPuzzleStrokeOperation(id, {
          start: marks,
          before: shownMarks,
          after: previewFleetPuzzleStroke(
            fleetPuzzleTutorialBoard,
            marks,
            nextStroke,
          ),
        }) ?? current,
    );
  }

  function handlePressLine(line: FleetPuzzleLine): void {
    const next = perform({ type: "fill-line", line });
    const id = nextOperationId.current++;
    setOperation(
      (current) =>
        createFleetPuzzleLineOperation(id, fleetPuzzleTutorialBoard, {
          line,
          before: marks,
          after: next.boardState,
        }) ?? current,
    );
  }

  function restart(): void {
    setStroke(null);
    setOperation(null);
    setSelectedMark(INITIAL_FLEET_PUZZLE_SELECTED_MARK);
    setHintedProgress(null);
    setFinishedStep(null);
    setLingerEndedProgress(null);
    setRecall(null);
    setProgress(startTutorial(fleetPuzzleTutorial));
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

  function listFittedCells(): readonly number[] {
    const goal = getTutorialSituation(fleetPuzzleTutorial, shownProgress).step
      ?.goal;
    if (!playing || goal === undefined) {
      return [];
    }
    return operation !== null &&
      "cellIndices" in operation &&
      goal.type === "decide-cells"
      ? operation.cellIndices.filter(
          (cellIndex) =>
            goal.targetCellIndices.includes(cellIndex) &&
            marks[cellIndex] === goal.targetMark,
        )
      : [];
  }

  /** 次の手に置く物が選ばれていなければ、選ぶほうを指す。船か海かを自分で選ばせる手順では指さない。 */
  function findToggleCue(): FleetPuzzlePlacedMark | null {
    const goal = playing && !lingering ? step?.goal : undefined;
    const requiredMark =
      pointed === null
        ? goal?.type === "decide-cells" && goal.placeableMarks.length === 1
          ? goal.targetMark
          : null
        : pointed.mark;
    return requiredMark === selectedMark ? null : requiredMark;
  }

  function createCellOverlays(): ReadonlyMap<number, ReactNode> {
    const overlays = new Map<number, ReactNode>();
    function add(
      cellIndex: number,
      kind: FleetPuzzleTutorialCue,
      id = recallId,
    ) {
      overlays.set(cellIndex, renderCue(kind, id, marks[cellIndex] ?? null));
    }
    if (!playing) {
      return overlays;
    }
    for (const cellIndex of listFittedCells()) {
      add(cellIndex, "acknowledgement", operation?.id ?? 0);
    }
    if (pointed !== null) {
      add(
        pointed.cellIndex,
        toggleCue !== null
          ? "mark"
          : fix !== null && marks[fix.cellIndex] === "ship"
            ? "fix-pointer"
            : "pointer",
      );
      return overlays;
    }
    if (lingering || step?.goal.type !== "decide-cells") {
      return overlays;
    }
    // マスか、船か海かを選ばせる手順は、指を添えずに自分で選ばせる。
    const chooses =
      toggleCue !== null ||
      step.goal.placeableMarks.length > 1 ||
      step.goal.markedCellIndices.length > step.goal.targetCellIndices.length;
    listFleetPuzzleTutorialStepCells(step, marks).forEach(
      function addStepCue(cellIndex, order) {
        add(cellIndex, chooses || order > 0 ? "mark" : "pointer");
      },
    );
    return overlays;
  }

  const completed = phase === "solved" || phase === "completed";
  const completion = completed
    ? createFleetPuzzleCompletion({
        size: fleetPuzzleTutorialBoard.size,
        marks,
        operation,
      })
    : null;
  const shownMarks =
    stroke === null
      ? marks
      : previewFleetPuzzleStroke(fleetPuzzleTutorialBoard, marks, stroke);
  const view = completed
    ? goalView
    : createFleetPuzzleBoardView(fleetPuzzleTutorialBoard, shownMarks, marks);
  const { step: shownStep } = getTutorialSituation(
    fleetPuzzleTutorial,
    shownProgress,
  );
  const linePressAccepted = acceptsFleetPuzzleTutorialLinePress(
    shownStep,
    marks,
  );
  // 本番と同じ反応のうち、まだ伝えていないことの知らせと、今は押せない数字の色は見せない。
  const taughtView = {
    ...view,
    lines: view.lines.map((line) =>
      earnedRuleIds.includes("clue") && (linePressAccepted || !line.fillable)
        ? line
        : { ...line, state: "short" as const, fillable: false },
    ),
    fleet: view.fleet.map((count) =>
      earnedRuleIds.includes("fleet")
        ? count
        : { ...count, markedCount: 0, surplusCount: 0, violated: false },
    ),
  };
  const shownView = completed ? view : taughtView;
  const toggleCue = findToggleCue();
  const cellOverlays = createCellOverlays();
  const cuedLine =
    playing && !lingering ? findFleetPuzzleTutorialCuedLine(step, marks) : null;

  function renderBoard({
    scene,
    playing: introPlaying,
    onSceneEnd,
  }: TutorialStageBoardIntro) {
    return (
      <div
        className={
          phase === "completed"
            ? "w-[min(100cqw,100cqh-3.75rem,28rem)]"
            : // 切り替えの分だけ低くなる盤面のマスを小さくしすぎないよう、盤面のまわりの余白を詰める。
              "w-[min(100cqw,100cqh-7.5rem,28rem)] [--fleet-puzzle-board-margin:--spacing(1)]"
        }
      >
        <FleetPuzzleClearAnimation
          active={phase === "solved"}
          stepCount={clearStepCount}
          onComplete={handleClearAnimationComplete}
        >
          <TutorialCrossFadeIntroScene
            scene={scene}
            playing={introPlaying}
            onSceneEnd={onSceneEnd}
          >
            {(showsGoal) => (
              <div className="flex flex-col items-center gap-3">
                <div className="aspect-square w-full">
                  <FleetPuzzleBoard
                    view={showsGoal ? goalView : shownView}
                    operation={showsGoal ? null : operation}
                    completion={showsGoal ? goalCompletion : completion}
                    selectedMark={selectedMark}
                    interactionDisabled={!playing}
                    cellOverlays={showsGoal ? undefined : cellOverlays}
                    clueOverlay={
                      showsGoal || cuedLine === null
                        ? null
                        : {
                            line: cuedLine,
                            // 合った数字を読ませるので、数字に重なる指は添えない。
                            overlay: renderCue("mark", recallId, null),
                          }
                    }
                    onTraceStroke={handleTraceStroke}
                    onEndStroke={handleEndStroke}
                    onCancelStroke={() => setStroke(null)}
                    onPressClue={handlePressLine}
                  />
                </div>
                <div
                  className={cn(
                    "w-full",
                    phase === "completed" &&
                      "animate-in fade-in-0 fill-mode-backwards duration-(--duration-slow) motion-reduce:animate-none",
                  )}
                  style={{ animationDelay: `${FLEET_LIST_RETURN_DELAY_MS}ms` }}
                >
                  <FleetPuzzleFleetList
                    fleet={(showsGoal ? goalView : shownView).fleet}
                  />
                </div>
                {phase !== "completed" && (
                  // 解き終えて盤面が縮むときは、押す物が無いので外す。見せる前も場所を取り、現れたときに盤面と一覧を動かさない。
                  <div
                    className={cn(
                      // 切り替えを指す指が、下の一言に重ならないだけ空ける。
                      "-mt-1 w-[min(18rem,100cqw)] pb-2",
                      !showsGoal &&
                        showsFleetPuzzleTutorialMarkToggle(
                          shownProgress.stepIndex,
                        )
                        ? "animate-in fade-in-0 duration-(--duration-slow) motion-reduce:animate-none"
                        : "invisible",
                    )}
                  >
                    <FleetPuzzleMarkToggle
                      selectedMark={selectedMark}
                      disabled={!playing}
                      onSelect={setSelectedMark}
                      cue={
                        toggleCue === null
                          ? null
                          : {
                              mark: toggleCue,
                              overlay: (
                                <span
                                  aria-hidden="true"
                                  className="pointer-events-none absolute inset-0 rounded-[inherit]"
                                >
                                  <TutorialCue
                                    kind="pointer"
                                    placement="center"
                                    recallId={recallId}
                                    ground="light"
                                  />
                                </span>
                              ),
                            }
                      }
                    />
                  </div>
                )}
              </div>
            )}
          </TutorialCrossFadeIntroScene>
        </FleetPuzzleClearAnimation>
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

  return (
    <TutorialOverlay
      presentation="stage"
      open={open}
      title={FLEET_PUZZLE_DISPLAY_NAME}
      pictogram={fleetPuzzlePictogram}
      background={<FleetPuzzleGround />}
      groundDesign={fleetPuzzleGroundDesign}
      intro={fleetPuzzleTutorial.intro}
      recap={fleetPuzzleTutorial.rules.map((rule) => rule.label)}
      message={
        hint?.message ??
        getTutorialMessage(fleetPuzzleTutorial, shownProgress, {
          entry: finish.entry,
          violationSettled: true,
        })
      }
      phase={phase}
      progress={
        playing || phase === "intro"
          ? getFleetPuzzleTutorialProgressRatio(marks)
          : 1
      }
      progressStepCount={FLEET_PUZZLE_TUTORIAL_PROGRESS_STEP_COUNT}
      finish={finish}
      renderBoard={renderBoard}
      onIntroEnd={() => setProgress(finishTutorialIntro)}
      onRestart={handleRestart}
      renderHowToPlayDialog={(control) => (
        <FleetPuzzleHowToPlayDialog {...control} />
      )}
      onRequestHint={
        hintRequestable && hint === null
          ? () => setHintedProgress(progress)
          : null
      }
      onClose={handleClose}
    />
  );
}

export const _private = { NEXT_STEP_CUE_DELAY_MS };

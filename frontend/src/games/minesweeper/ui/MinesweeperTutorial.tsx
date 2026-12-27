import { useCallback, useRef, useState } from "react";
import {
  type TutorialFinish,
  TutorialOverlay,
  type TutorialPlayStart,
  type TutorialStageBoardIntro,
} from "@/components/TutorialOverlay";
import { MINESWEEPER_DISPLAY_NAME } from "@/games/minesweeper/display-name";
import type { MinesweeperInputMode } from "@/games/minesweeper/input-mode";
import {
  createMinesweeperFlagOperation,
  createMinesweeperOpeningOperation,
  type MinesweeperOperation,
} from "@/games/minesweeper/play/use-minesweeper-play";
import {
  describeMinesweeperTutorialHint,
  findMinesweeperTutorialHint,
  getMinesweeperTutorialProgressRatio,
  getMinesweeperTutorialStepCellIndices,
  getMinesweeperTutorialStepSpotlitCellIndices,
  getMinesweeperTutorialVisibleCells,
  MINESWEEPER_TUTORIAL_COLUMNS,
  MINESWEEPER_TUTORIAL_MINE_COUNT,
  MINESWEEPER_TUTORIAL_PROGRESS_STEP_COUNT,
  MINESWEEPER_TUTORIAL_RECAP,
  MINESWEEPER_TUTORIAL_ROWS,
  type MinesweeperTutorialAction,
  type MinesweeperTutorialBoardState,
  type MinesweeperTutorialHint,
  type MinesweeperTutorialRuleId,
  minesweeperTutorial,
  minesweeperTutorialModeSwitchDetails,
} from "@/games/minesweeper/tutorial/tutorial";
import type { MinesweeperCellCue } from "@/games/minesweeper/ui/board/cell-cue";
import { MinesweeperClearAnimation } from "@/games/minesweeper/ui/board/clear/MinesweeperClearAnimation";
import { INPUT_MODE_TOGGLE_AREA_HEIGHT } from "@/games/minesweeper/ui/board/input-mode-toggle-area";
import { MinesweeperBoard } from "@/games/minesweeper/ui/board/MinesweeperBoard";
import { MinesweeperGround } from "@/games/minesweeper/ui/MinesweeperGround";
import { MinesweeperHowToPlayDialog } from "@/games/minesweeper/ui/MinesweeperHowToPlayDialog";
import { MinesweeperTutorialCover } from "@/games/minesweeper/ui/MinesweeperTutorial/MinesweeperTutorialCover";
import {
  MinesweeperTutorialModeToggle,
  type MinesweeperTutorialToggleCue,
} from "@/games/minesweeper/ui/MinesweeperTutorial/MinesweeperTutorialModeToggle";
import { minesweeperGroundDesign } from "@/games/minesweeper/ui/minesweeper-ground-design";
import { minesweeperPictogram } from "@/games/minesweeper/ui/minesweeper-pictogram";
import { useMinesweeperSoundEffects } from "@/games/minesweeper/ui/use-minesweeper-sound-effects";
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

/** 切り替えを指す手の絵は切り替えの下へはみ出すので、その下の説明文に重ならないよう空ける。 */
const TOGGLE_CUE_HAND_ROOM = "0.75rem";
/** 盤が、上の進み具合の棒に付いて見えないだけの間。 */
const BOARD_TOP_ROOM = "0.625rem";

type MinesweeperTutorialProgress = TutorialProgress<
  MinesweeperTutorialRuleId,
  MinesweeperTutorialBoardState
>;

type MinesweeperTutorialProps = {
  open: boolean;
  playStart?: TutorialPlayStart;
  initialProgress?: MinesweeperTutorialProgress;
  onClose: () => void;
};

type MinesweeperTutorialRecall = {
  id: number;
  progress: MinesweeperTutorialProgress;
};

const goalBoardState = minesweeperTutorial.goal();

const startRevealedCellIndices =
  minesweeperTutorial.start().puzzle.revealedCellIndices;

const startCoveredCellIndices = Array.from(
  { length: MINESWEEPER_TUTORIAL_ROWS * MINESWEEPER_TUTORIAL_COLUMNS },
  (_, cellIndex) => cellIndex,
).filter((cellIndex) => !startRevealedCellIndices.includes(cellIndex));

const gameProgressByPhase = {
  intro: "playing",
  playing: "playing",
  solved: "clearing",
  completed: "result",
} as const satisfies Record<MinesweeperTutorialProgress["phase"], GameProgress>;

function createOperation(
  action: MinesweeperTutorialAction,
  previous: MinesweeperTutorialBoardState,
  next: MinesweeperTutorialBoardState,
  id: number,
): MinesweeperOperation {
  return action.type === "flag"
    ? createMinesweeperFlagOperation(id, action.cellIndex, next.puzzle)
    : createMinesweeperOpeningOperation(
        id,
        action.cellIndex,
        previous.puzzle,
        next.puzzle,
      );
}

function getCellCues(
  { lastMove, moveCount }: MinesweeperTutorialBoardState,
  markedCellIndices: readonly number[],
  recallId: number | null,
  pointed: boolean,
): MinesweeperCellCue[] {
  return [
    ...(lastMove?.fittedCellIndices ?? []).map(
      (cellIndex): MinesweeperCellCue => ({
        cellIndex,
        kind: "fitted",
        id: moveCount,
      }),
    ),
    ...markedCellIndices.map(
      (cellIndex, order): MinesweeperCellCue => ({
        cellIndex,
        kind: recallId === null ? "hint" : "recall",
        id: recallId ?? 0,
        pointed: pointed && order === 0,
      }),
    ),
  ];
}

export function MinesweeperTutorial({
  open,
  playStart,
  initialProgress,
  onClose,
}: MinesweeperTutorialProps) {
  const [progress, setProgress] = useState<MinesweeperTutorialProgress>(
    () => initialProgress ?? startTutorial(minesweeperTutorial),
  );
  const [mode, setMode] = useState<MinesweeperInputMode>("reveal");
  const [operation, setOperation] = useState<MinesweeperOperation | null>(null);
  // `id` は、もう一度始めても本番の効果音が同じ知らせとみなさないよう、開いている間ずっと増やす。
  const nextOperationIdRef = useRef(1);
  const [hintRequestedProgress, setHintRequestedProgress] =
    useState<MinesweeperTutorialProgress | null>(null);
  const [recall, setRecall] = useState<MinesweeperTutorialRecall | null>(null);
  const [helpedStepIndex, setHelpedStepIndex] = useState<number | null>(null);
  const situation = getTutorialSituation(minesweeperTutorial, progress);
  const { step } = situation;
  const playing = progress.phase === "playing";
  const guiding = playing && step !== null;
  const recallId = recall?.progress === progress ? recall.id : null;
  const { boardState } = progress;
  const hintRequestable = playing && step === null;
  const hint: MinesweeperTutorialHint | null =
    hintRequestable && hintRequestedProgress === progress
      ? findMinesweeperTutorialHint(situation, boardState)
      : null;
  const choosing = guiding && step.reasonCellIndices.length > 0;
  const stepMarked =
    guiding && (!choosing || helpedStepIndex === progress.stepIndex);
  const markedCellIndices = stepMarked
    ? getMinesweeperTutorialStepCellIndices(situation, boardState)
    : hint
      ? [hint.cellIndex]
      : [];
  const requiredMode: MinesweeperInputMode | null = stepMarked
    ? step.operation
    : (hint?.operation ?? null);
  const modeMismatched = requiredMode !== null && requiredMode !== mode;
  const toggleCue: MinesweeperTutorialToggleCue | null = modeMismatched
    ? { mode: requiredMode, recallId }
    : null;
  const spotlitCellIndices = getSpotlitCellIndices();
  const message = getMessage();

  useMinesweeperSoundEffects(operation, gameProgressByPhase[progress.phase]);

  function getSpotlitCellIndices(): number[] | null {
    if (choosing) {
      const { lastMove } = boardState;
      return [
        ...getMinesweeperTutorialStepSpotlitCellIndices(step, boardState),
        ...markedCellIndices,
        ...(lastMove?.fittedCellIndices ?? []),
        ...(lastMove?.steppedMine ? [lastMove.cellIndex] : []),
      ];
    }
    return hint ? [hint.cellIndex, ...hint.reasonCellIndices] : null;
  }

  function getMessage(): TutorialMessage {
    const tutorialMessage = getTutorialMessage(minesweeperTutorial, progress, {
      entry: playStart ? "home" : "play",
      violationSettled: true,
    });
    if (hint) {
      return describeMinesweeperTutorialHint(boardState, hint);
    }
    if (step !== null && stepMarked && modeMismatched) {
      return {
        ...tutorialMessage,
        detail: minesweeperTutorialModeSwitchDetails[step.operation],
      };
    }
    return tutorialMessage;
  }

  const handleClearAnimationComplete = useCallback(() => {
    setProgress(completeTutorial);
  }, []);

  function handleIntroEnd(): void {
    setProgress(finishTutorialIntro);
  }

  function handleIgnoredAction(): void {
    if (guiding) {
      setHelpedStepIndex(progress.stepIndex);
      setRecall((current) => ({ id: (current?.id ?? 0) + 1, progress }));
    }
  }

  function perform(action: MinesweeperTutorialAction): void {
    const next = performTutorialAction(minesweeperTutorial, progress, action);
    if (next === progress) {
      handleIgnoredAction();
      return;
    }
    if (guiding && next.violated) {
      setHelpedStepIndex(progress.stepIndex);
    }
    setProgress(next);
    setOperation(
      createOperation(
        action,
        progress.boardState,
        next.boardState,
        nextOperationIdRef.current++,
      ),
    );
  }

  function handleRevealCell(cellIndex: number): void {
    perform({ type: "reveal", cellIndex });
  }

  function handleToggleFlag(cellIndex: number): void {
    perform({ type: "flag", cellIndex });
  }

  function handleChordCell(cellIndex: number): void {
    perform({ type: "chord", cellIndex });
  }

  function restart(): void {
    setHintRequestedProgress(null);
    setHelpedStepIndex(null);
    setRecall(null);
    setOperation(null);
    setMode("reveal");
    setProgress(startTutorial(minesweeperTutorial));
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

  function renderBoard({
    scene,
    playing: scenePlaying,
    onSceneEnd,
  }: TutorialStageBoardIntro) {
    const goalShown = scene === "goal" || (scene === "start" && scenePlaying);
    const shownBoardState = goalShown ? goalBoardState : boardState;
    const cuesShown = scene === null && playing;
    return (
      <div
        className="flex flex-col gap-4.5"
        style={{
          width: `min(100cqw, 100cqh - ${INPUT_MODE_TOGGLE_AREA_HEIGHT} - ${TOGGLE_CUE_HAND_ROOM} - ${BOARD_TOP_ROOM}, 28rem)`,
          paddingBottom: TOGGLE_CUE_HAND_ROOM,
        }}
      >
        <MinesweeperClearAnimation
          active={
            progress.phase === "solved" || (scene === "goal" && scenePlaying)
          }
          onComplete={
            scene === "goal" ? onSceneEnd : handleClearAnimationComplete
          }
        >
          <MinesweeperTutorialCover
            active={scene === "start" && scenePlaying}
            rows={MINESWEEPER_TUTORIAL_ROWS}
            columns={MINESWEEPER_TUTORIAL_COLUMNS}
            startCoveredCellIndices={startCoveredCellIndices}
            onComplete={onSceneEnd}
          >
            {/* 導入からプレイへ切り替えるとき、開いたマスの表示を引き継がない。 */}
            <MinesweeperBoard
              key={goalShown ? "goal" : "play"}
              rows={MINESWEEPER_TUTORIAL_ROWS}
              columns={MINESWEEPER_TUTORIAL_COLUMNS}
              cells={getMinesweeperTutorialVisibleCells(shownBoardState)}
              mode={mode}
              interactionDisabled={!playing}
              cues={
                cuesShown
                  ? getCellCues(
                      boardState,
                      markedCellIndices,
                      recallId,
                      !modeMismatched,
                    )
                  : []
              }
              spotlitCellIndices={cuesShown ? spotlitCellIndices : null}
              onRevealCell={handleRevealCell}
              onToggleFlag={handleToggleFlag}
              onChordCell={handleChordCell}
              onIneffectiveCellPress={handleIgnoredAction}
            />
          </MinesweeperTutorialCover>
        </MinesweeperClearAnimation>
        <MinesweeperTutorialModeToggle
          mineCount={MINESWEEPER_TUTORIAL_MINE_COUNT}
          flagCount={shownBoardState.puzzle.flaggedCellIndices.length}
          mode={mode}
          cue={cuesShown ? toggleCue : null}
          onModeChange={setMode}
        />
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
      title={MINESWEEPER_DISPLAY_NAME}
      pictogram={minesweeperPictogram}
      background={<MinesweeperGround />}
      groundDesign={minesweeperGroundDesign}
      intro={minesweeperTutorial.intro}
      recap={MINESWEEPER_TUTORIAL_RECAP}
      message={message}
      phase={progress.phase}
      spotlighting={spotlitCellIndices !== null}
      progress={
        progress.phase === "solved" || progress.phase === "completed"
          ? 1
          : getMinesweeperTutorialProgressRatio(progress.stepIndex, boardState)
      }
      progressStepCount={MINESWEEPER_TUTORIAL_PROGRESS_STEP_COUNT}
      finish={finish}
      renderBoard={renderBoard}
      onIntroEnd={handleIntroEnd}
      onRestart={handleRestart}
      renderHowToPlayDialog={(control) => (
        <MinesweeperHowToPlayDialog {...control} />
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

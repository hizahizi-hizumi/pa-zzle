import { GamePlayFrame } from "@/components/GamePlayFrame";
import { UndoButton } from "@/components/UndoButton";
import { getFittedBoardStyle } from "@/games/fitted-board-style";
import type { NurikabeDifficulty } from "@/games/nurikabe/difficulty";
import type { NurikabeOperation } from "@/games/nurikabe/play/stroke-operation";
import type { NurikabeResult } from "@/games/nurikabe/play/use-nurikabe-play";
import type { NurikabeInputMode } from "@/games/nurikabe/puzzle/transitions";
import type { NurikabeCellView } from "@/games/nurikabe/session/session";
import { NurikabeClearAnimation } from "@/games/nurikabe/ui/board/clear/NurikabeClearAnimation";
import { NurikabeBoard } from "@/games/nurikabe/ui/board/NurikabeBoard";
import { NurikabeIslandInputToggle } from "@/games/nurikabe/ui/NurikabeIslandInputToggle";
import { nurikabeGameIdentity } from "@/games/nurikabe/ui/nurikabe-game-identity";
import { NurikabeResultScreen } from "@/games/nurikabe/ui/result/NurikabeResultScreen";
import { NURIKABE_SEA_ERASURE_LABEL } from "@/games/nurikabe/ui/score-vocabulary";
import { useNurikabeSoundEffects } from "@/games/nurikabe/ui/use-nurikabe-sound-effects";
import type {
  GamePlayScreenProps,
  RestartableGamePlayScreenProps,
  UndoableGamePlayScreenProps,
} from "@/games/play";
import type { PressButton } from "@/games/press-button";

type NurikabePlayProps = GamePlayScreenProps<
  NurikabeDifficulty,
  NurikabeResult
> &
  RestartableGamePlayScreenProps &
  UndoableGamePlayScreenProps & {
    width: number;
    height: number;
    cells: readonly NurikabeCellView[];
    seaErasureCount: number;
    operation: NurikabeOperation | null;
    inputMode: NurikabeInputMode;
    onToggleIslandInput: () => void;
    onStartStroke: (cellIndex: number, button: PressButton) => void;
    onExtendStroke: (enteredCellIndices: readonly number[]) => void;
    onEndStroke: () => void;
    onCancelStroke: () => void;
  };

const BOARD_LIMITS = {
  maxWidth: "42rem",
  // 盤と同じ箱に入れる操作の並びの高さと、盤の上下の余白。
  blockSpace: "(1rem + 1.375rem + 3rem + var(--spacing-play-controls))",
} as const;

export function NurikabePlay({
  difficulty,
  progress,
  elapsedMs,
  result,
  recordFeedback,
  width,
  height,
  cells,
  seaErasureCount,
  operation,
  inputMode,
  canUndo,
  onToggleIslandInput,
  onStartStroke,
  onExtendStroke,
  onEndStroke,
  onCancelStroke,
  onUndo,
  canRestart,
  onRestart,
  onReplay,
  onClearAnimationComplete,
  onStartNewProblem,
  onOpenGameHome,
  onBackToAppHome,
  onOpenHowToPlay,
  onOpenDiagnostics,
  renderSettingsDialog,
}: NurikabePlayProps) {
  const boardStyle = getFittedBoardStyle({ width, height }, BOARD_LIMITS);
  useNurikabeSoundEffects(
    operation,
    progress,
    width,
    height,
    cells.map(({ cell }) => cell),
  );

  return (
    <GamePlayFrame
      progress={progress}
      result={result}
      game={nurikabeGameIdentity}
      metrics={[
        {
          type: "count",
          label: NURIKABE_SEA_ERASURE_LABEL,
          count: seaErasureCount,
          // 盤面を戻すと塗った壁がまとめて加わり、100マスに届くので、3桁の幅を取っておく。
          reservedDigits: 3,
        },
        { type: "elapsed-time", elapsedMs },
      ]}
      canRestart={canRestart}
      onRestart={onRestart}
      onReplay={onReplay}
      onStartNewProblem={onStartNewProblem}
      onOpenGameHome={onOpenGameHome}
      onBackToAppHome={onBackToAppHome}
      onOpenHowToPlay={onOpenHowToPlay}
      onOpenDiagnostics={onOpenDiagnostics}
      renderSettingsDialog={renderSettingsDialog}
      renderResultScreen={(clearedResult) => (
        <NurikabeResultScreen
          difficulty={difficulty}
          result={clearedResult}
          recordFeedback={recordFeedback}
          onReplay={onReplay}
          onStartNewProblem={onStartNewProblem}
          onOpenGameHome={onOpenGameHome}
          onOpenDiagnostics={onOpenDiagnostics}
        />
      )}
    >
      {/* 操作の左右の端を盤にそろえるため、どちらも盤の幅を測れる1つの箱に入れる。 */}
      {/* 外周のマスからなぞり始めるので、画面の端の戻る操作に指が届かないよう左右に余白を取る。 */}
      <div className="flex min-h-0 flex-1 flex-col items-center px-4 [container-type:size]">
        <main className="flex min-h-0 flex-1 items-center">
          <div className="relative" style={boardStyle}>
            <NurikabeClearAnimation
              active={progress === "clearing"}
              onComplete={onClearAnimationComplete}
            >
              <NurikabeBoard
                width={width}
                height={height}
                cells={cells}
                operation={operation}
                solved={progress !== "playing"}
                interactionDisabled={progress !== "playing"}
                onStartStroke={onStartStroke}
                onExtendStroke={onExtendStroke}
                onEndStroke={onEndStroke}
                onCancelStroke={onCancelStroke}
              />
            </NurikabeClearAnimation>
          </div>
        </main>
        <footer
          className="mt-5.5 mb-play-controls flex h-12 shrink-0 items-center justify-between"
          style={{ width: boardStyle.width }}
        >
          <UndoButton disabled={!canUndo} onUndo={onUndo} />
          <NurikabeIslandInputToggle
            inputMode={inputMode}
            disabled={progress !== "playing"}
            onToggle={onToggleIslandInput}
          />
        </footer>
      </div>
    </GamePlayFrame>
  );
}

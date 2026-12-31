import { BoardClearAnimation } from "@/components/BoardClearAnimation";
import { GamePlayFrame } from "@/components/GamePlayFrame";
import { UndoButton } from "@/components/UndoButton";
import type { NurikabeDifficulty } from "@/games/nurikabe/difficulty";
import type { NurikabeOperation } from "@/games/nurikabe/play/stroke-operation";
import type { NurikabeResult } from "@/games/nurikabe/play/use-nurikabe-play";
import type { NurikabeCycleDirection } from "@/games/nurikabe/puzzle/transitions";
import type { NurikabeCellView } from "@/games/nurikabe/session/session";
import { NurikabeBoard } from "@/games/nurikabe/ui/board/NurikabeBoard";
import { nurikabeGameIdentity } from "@/games/nurikabe/ui/nurikabe-game-identity";
import { NurikabeResultScreen } from "@/games/nurikabe/ui/result/NurikabeResultScreen";
import { NURIKABE_SEA_ERASURE_LABEL } from "@/games/nurikabe/ui/score-vocabulary";
import { useNurikabeSoundEffects } from "@/games/nurikabe/ui/use-nurikabe-sound-effects";
import type {
  GamePlayScreenProps,
  RestartableGamePlayScreenProps,
  UndoableGamePlayScreenProps,
} from "@/games/play";
import { cn } from "@/lib/utils";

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
    onStartStroke: (
      cellIndex: number,
      direction: NurikabeCycleDirection,
    ) => void;
    onExtendStroke: (enteredCellIndices: readonly number[]) => void;
    onEndStroke: () => void;
    onCancelStroke: () => void;
  };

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
  canUndo,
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
  const solved = progress !== "playing";
  useNurikabeSoundEffects(operation, progress);

  return (
    <GamePlayFrame
      progress={progress}
      result={result}
      onSkipClear={onClearAnimationComplete}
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
      <BoardClearAnimation
        active={progress === "clearing"}
        onComplete={onClearAnimationComplete}
      >
        {/* 外周のマスからなぞり始めるので、画面の端の戻る操作に指が届かないよう左右に余白を取る。 */}
        <main className="flex min-h-0 flex-1 items-center justify-center px-4 py-2 [container-type:size]">
          <div
            className="relative"
            style={{
              width: `min(100cqw, calc(100cqh * ${width} / ${height}), 42rem)`,
              aspectRatio: `${width} / ${height}`,
            }}
          >
            <NurikabeBoard
              width={width}
              height={height}
              cells={cells}
              operation={operation}
              solved={solved}
              interactionDisabled={solved}
              onStartStroke={onStartStroke}
              onExtendStroke={onExtendStroke}
              onEndStroke={onEndStroke}
              onCancelStroke={onCancelStroke}
            />
          </div>
        </main>
        <footer
          data-clear="vanish"
          inert={solved}
          className={cn(
            "flex shrink-0 justify-center px-4 pt-5.5 pb-play-controls",
            solved && "opacity-0",
          )}
        >
          <UndoButton
            // 消える途中で、押せないときの見た目へ替えない。
            disabled={!canUndo && !solved}
            onUndo={onUndo}
          />
        </footer>
      </BoardClearAnimation>
    </GamePlayFrame>
  );
}

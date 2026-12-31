import { useEffect, useMemo, useRef } from "react";
import { BoardClearAnimation } from "@/components/BoardClearAnimation";
import { GamePlayFrame } from "@/components/GamePlayFrame";
import type {
  GamePlayScreenProps,
  RestartableGamePlayScreenProps,
} from "@/games/play";
import type { ReflectionDifficulty } from "@/games/reflection/difficulty";
import type {
  ReflectionLaserView,
  ReflectionOperation,
  ReflectionResult,
} from "@/games/reflection/play/use-reflection-play";
import {
  getReflectionInventoryPieceCount,
  type ReflectionBoard as ReflectionBoardState,
  type ReflectionInventory,
  type ReflectionPiece,
} from "@/games/reflection/puzzle/board";
import type {
  ReflectionClue,
  ReflectionEntry,
} from "@/games/reflection/puzzle/laser";
import { listReflectionClueMatches } from "@/games/reflection/puzzle/rules";
import type { ReflectionSelection } from "@/games/reflection/session/session";
import { getReflectionStageStyles } from "@/games/reflection/ui/board/board-geometry";
import { ReflectionBoard } from "@/games/reflection/ui/board/ReflectionBoard";
import {
  listReflectionStockPieces,
  ReflectionStock,
} from "@/games/reflection/ui/ReflectionStock";
import { reflectionGameIdentity } from "@/games/reflection/ui/reflection-game-identity";
import { ReflectionResultScreen } from "@/games/reflection/ui/result/ReflectionResultScreen";
import { useReflectionSoundEffects } from "@/games/reflection/ui/use-reflection-sound-effects";

type ReflectionPlayProps = GamePlayScreenProps<
  ReflectionDifficulty,
  ReflectionResult
> &
  RestartableGamePlayScreenProps & {
    board: ReflectionBoardState;
    clues: readonly ReflectionClue[];
    inventory: ReflectionInventory;
    stock: ReflectionInventory;
    selection: ReflectionSelection | null;
    laser: ReflectionLaserView | null;
    operation: ReflectionOperation | null;
    onSelectCell: (cellIndex: number) => void;
    onSelectStockPiece: (piece: ReflectionPiece) => void;
    onSelectClue: (entry: ReflectionEntry) => void;
    onRemovePiece: (cellIndex: number) => void;
    onClearSelection: () => void;
  };

// 縦に使うのは、盤面とストックの間（gap-7）。
const stageStyles = getReflectionStageStyles({
  reservedHeight: "1.75rem",
  maximumWidth: "44rem",
  stockSideMargin: "0.75rem",
});

function getStockKeyIndex(key: string): number | null {
  return /^[1-9]$/.test(key) ? Number(key) - 1 : null;
}

export function ReflectionPlay({
  difficulty,
  progress,
  elapsedMs,
  result,
  recordFeedback,
  board,
  clues,
  inventory,
  stock,
  selection,
  laser,
  operation,
  canRestart,
  onSelectCell,
  onSelectStockPiece,
  onSelectClue,
  onRemovePiece,
  onClearSelection,
  onRestart,
  onReplay,
  onClearAnimationComplete,
  onStartNewProblem,
  onOpenGameHome,
  onBackToAppHome,
  onOpenHowToPlay,
  onOpenDiagnostics,
  renderSettingsDialog,
}: ReflectionPlayProps) {
  const playing = progress === "playing";
  const clueMatches = useMemo(
    () => listReflectionClueMatches(board, clues),
    [board, clues],
  );
  const playAreaRef = useRef<HTMLElement>(null);
  useReflectionSoundEffects(operation, progress);

  // 開いた直後のようにフォーカスが body にある場合も受けるため、window で受ける。
  useEffect(() => {
    if (!playing) return;

    function handleKeyDown(event: KeyboardEvent): void {
      // メニューやダイアログはプレイ画面の外へ描かれる。そこでの操作は盤面へ流さない。
      const { target } = event;
      const targetsPlayArea =
        target === document.body ||
        (target instanceof Node && playAreaRef.current?.contains(target));
      if (
        !targetsPlayArea ||
        event.defaultPrevented ||
        event.repeat ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey
      ) {
        return;
      }

      if (event.key === "Escape") {
        onClearSelection();
        return;
      }

      const stockIndex = getStockKeyIndex(event.key);
      const piece =
        stockIndex === null
          ? undefined
          : listReflectionStockPieces(inventory)[stockIndex];
      if (piece) {
        event.preventDefault();
        onSelectStockPiece(piece);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [playing, inventory, onClearSelection, onSelectStockPiece]);

  return (
    <GamePlayFrame
      ref={playAreaRef}
      progress={progress}
      result={result}
      onSkipClear={onClearAnimationComplete}
      game={reflectionGameIdentity}
      metrics={[{ type: "elapsed-time", elapsedMs }]}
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
        <ReflectionResultScreen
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
        <main className="min-h-0 flex-1 px-1 pb-1 max-sm:-mt-5 max-sm:pb-4.75 sm:px-3">
          <div className="flex size-full flex-col items-center justify-center gap-7 max-sm:gap-0 [container-type:size]">
            <div
              className="relative aspect-square max-sm:my-auto"
              style={stageStyles.board}
            >
              <ReflectionBoard
                board={board}
                clues={clues}
                clueMatches={clueMatches}
                selection={selection}
                laser={laser}
                interactionDisabled={!playing}
                completed={!playing}
                allPiecesPlaced={getReflectionInventoryPieceCount(stock) === 0}
                onSelectCell={onSelectCell}
                onSelectClue={onSelectClue}
                onRemovePiece={onRemovePiece}
              />
            </div>
            <div style={stageStyles.stock}>
              <ReflectionStock
                inventory={inventory}
                stock={stock}
                selection={selection}
                selectedBoardPiece={
                  selection?.type === "cell"
                    ? (board.cells[selection.cellIndex] ?? null)
                    : null
                }
                disabled={!playing}
                completed={!playing}
                onSelectStockPiece={onSelectStockPiece}
              />
            </div>
          </div>
        </main>
      </BoardClearAnimation>
    </GamePlayFrame>
  );
}

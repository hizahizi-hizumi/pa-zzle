import { type CSSProperties, useEffect, useState } from "react";
import { GamePlayFrame } from "@/components/GamePlayFrame";
import { playClearAwayClassName } from "@/components/play-part-styles";
import { UndoButton } from "@/components/UndoButton";
import type { BridgesDifficulty } from "@/games/bridges/difficulty";
import type {
  BridgesEdgeNotice,
  BridgesResult,
} from "@/games/bridges/play/use-bridges-play";
import type { BridgesBoard as BridgesBoardState } from "@/games/bridges/puzzle/board";
import type { BridgesIslandStatus } from "@/games/bridges/puzzle/rules";
import type { BridgeCount } from "@/games/bridges/puzzle/state";
import type { BridgesCycleDirection } from "@/games/bridges/puzzle/transitions";
import { BridgesSeparationNotice } from "@/games/bridges/ui/BridgesPlay/BridgesSeparationNotice";
import { BridgesStatusAnnouncement } from "@/games/bridges/ui/BridgesPlay/BridgesStatusAnnouncement";
import { BridgesBoard } from "@/games/bridges/ui/board/BridgesBoard";
import {
  createBoardView,
  getIslandSpan,
} from "@/games/bridges/ui/board/board-geometry";
import { BOARD_SETTLE_DELAY_MS } from "@/games/bridges/ui/board-settle-delay";
import { bridgesGameIdentity } from "@/games/bridges/ui/bridges-game-identity";
import { BridgesResultScreen } from "@/games/bridges/ui/result/BridgesResultScreen";
import { useBridgesSoundEffects } from "@/games/bridges/ui/use-bridges-sound-effects";
import type {
  GamePlayScreenProps,
  RestartableGamePlayScreenProps,
  UndoableGamePlayScreenProps,
} from "@/games/play";
import { PLAY_OPERATION_LABELS } from "@/games/play-vocabulary";
import { cn } from "@/lib/utils";

type BridgesPlayProps = GamePlayScreenProps<BridgesDifficulty, BridgesResult> &
  RestartableGamePlayScreenProps &
  UndoableGamePlayScreenProps & {
    board: BridgesBoardState;
    bridges: readonly BridgeCount[];
    islandStatuses: readonly BridgesIslandStatus[];
    separatedGroupCount: number | null;
    edgeNotice: BridgesEdgeNotice | null;
    undoCount: number;
    onCycleEdge: (edge: number, direction?: BridgesCycleDirection) => void;
  };

export function BridgesPlay({
  difficulty,
  progress,
  elapsedMs,
  result,
  recordFeedback,
  board,
  bridges,
  islandStatuses,
  separatedGroupCount,
  edgeNotice,
  undoCount,
  canUndo,
  canRestart,
  onCycleEdge,
  onUndo,
  onRestart,
  onReplay,
  onClearAnimationComplete,
  onStartNewProblem,
  onOpenGameHome,
  onBackToAppHome,
  onOpenHowToPlay,
  onOpenDiagnostics,
  renderSettingsDialog,
}: BridgesPlayProps) {
  useBridgesSoundEffects(edgeNotice, progress);
  const view = createBoardView(board);
  // 盤面ごとに待ち直すので、組の数ではなく今の盤面の橋の並びで、続いた盤面かを見分ける。
  const [settledBridges, setSettledBridges] = useState<
    readonly BridgeCount[] | null
  >(null);
  const shownSeparatedGroupCount =
    progress === "playing" && settledBridges === bridges
      ? separatedGroupCount
      : null;

  useEffect(() => {
    if (separatedGroupCount === null) {
      return;
    }
    const timer = window.setTimeout(
      () => setSettledBridges(bridges),
      BOARD_SETTLE_DELAY_MS,
    );
    return () => {
      window.clearTimeout(timer);
      // 待ったは前の盤面の配列をそのまま戻すので、知らせた盤面へ戻ったときも待ち直すよう、盤面を離れたら忘れる。
      setSettledBridges(null);
    };
  }, [bridges, separatedGroupCount]);

  return (
    <GamePlayFrame
      progress={progress}
      result={result}
      onSkipClear={onClearAnimationComplete}
      game={bridgesGameIdentity}
      metrics={[
        { type: "elapsed-time", elapsedMs },
        { type: "count", label: PLAY_OPERATION_LABELS.undo, count: undoCount },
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
        <BridgesResultScreen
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
      <main
        // 見出しの字と「待った」から同じだけ離すため、見出しの字の下の余白を盤面の置き場所に含める。下の空きには知らせの文を出す。
        // 島の左右は24px空ける。マスの多い盤面は橋を押し分けにくいので、外側の指を受ける余白を画面の端から8pxまで広げ、その分だけマスを大きくする。
        className="relative -mt-4.5 grid min-h-0 flex-1 grid-rows-[minmax(3rem,1fr)_auto_minmax(3rem,1fr)] justify-items-center [container-type:size] [--bridges-island-span:min(max(100cqw-3rem,(100cqw-1rem)/var(--bridges-view-ratio)),100cqh-6rem)]"
        style={
          {
            "--bridges-view-ratio": view.width / getIslandSpan(board),
          } as CSSProperties
        }
      >
        <div className="relative row-start-2 size-(--bridges-island-span)">
          {/* 盤面は外周の島の外側にも指を受ける余白を持つので、置き場所からはみ出す。 */}
          <div className="absolute top-1/2 left-1/2 aspect-square -translate-1/2 w-[calc(var(--bridges-island-span)*var(--bridges-view-ratio))]">
            <BridgesBoard
              board={board}
              bridges={bridges}
              islandStatuses={islandStatuses}
              edgeNotice={edgeNotice}
              clearing={progress === "clearing"}
              solved={progress !== "playing"}
              interactionDisabled={progress !== "playing"}
              // 盤面は第2引数に押し方を渡すので、プレイの第2引数（回す向き）へ流さないよう包む。
              onCycleEdge={(edge) => onCycleEdge(edge)}
              onCycleEdgeBackward={(edge) => onCycleEdge(edge, "backward")}
              onClearAnimationComplete={onClearAnimationComplete}
            />
          </div>
        </div>
        <div className="row-start-3 flex items-center">
          {shownSeparatedGroupCount !== null && (
            <BridgesSeparationNotice groupCount={shownSeparatedGroupCount} />
          )}
        </div>
        <BridgesStatusAnnouncement
          board={board}
          notice={edgeNotice}
          solved={progress !== "playing"}
          separatedGroupCount={shownSeparatedGroupCount}
        />
      </main>
      <footer
        className={cn(
          "mb-play-controls flex shrink-0 justify-center px-4",
          progress === "clearing" && playClearAwayClassName,
        )}
      >
        <UndoButton disabled={!canUndo} onUndo={onUndo} />
      </footer>
    </GamePlayFrame>
  );
}

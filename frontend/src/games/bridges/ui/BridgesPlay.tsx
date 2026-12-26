import { type CSSProperties, useEffect, useRef, useState } from "react";

import { GamePlayFrame } from "@/components/GamePlayFrame";
import { UndoButton } from "@/components/UndoButton";
import type { BridgesDifficulty } from "@/games/bridges/difficulty";
import { BRIDGES_DISPLAY_NAME } from "@/games/bridges/display-name";
import type {
  BridgesEdgeNotice,
  BridgesResult,
} from "@/games/bridges/play/use-bridges-play";
import type { BridgesBoard as BridgesBoardState } from "@/games/bridges/puzzle/board";
import type { BridgesIslandStatus } from "@/games/bridges/puzzle/rules";
import type { BridgeCount } from "@/games/bridges/puzzle/state";
import type { BridgesCycleDirection } from "@/games/bridges/puzzle/transitions";
import { BridgesGround } from "@/games/bridges/ui/BridgesGround";
import { BridgesSeparationNotice } from "@/games/bridges/ui/BridgesPlay/BridgesSeparationNotice";
import { BridgesStatusAnnouncement } from "@/games/bridges/ui/BridgesPlay/BridgesStatusAnnouncement";
import { useOpenSea } from "@/games/bridges/ui/BridgesPlay/use-open-sea";
import { BridgesBoard } from "@/games/bridges/ui/board/BridgesBoard";
import {
  createBoardView,
  getIslandSpan,
} from "@/games/bridges/ui/board/board-geometry";
import { BOARD_SETTLE_DELAY_MS } from "@/games/bridges/ui/board-settle-delay";
import { bridgesGroundDesign } from "@/games/bridges/ui/bridges-ground-design";
import { BridgesResultScreen } from "@/games/bridges/ui/result/BridgesResultScreen";
import { useBridgesSoundEffects } from "@/games/bridges/ui/use-bridges-sound-effects";
import type {
  GamePlayScreenProps,
  RestartableGamePlayScreenProps,
  UndoableGamePlayScreenProps,
} from "@/games/play";
import { PLAY_OPERATION_LABELS } from "@/games/play-vocabulary";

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
  useBridgesSoundEffects(edgeNotice, progress, board, bridges);
  const view = createBoardView(board);
  const seaRef = useRef<HTMLDivElement>(null);
  const boardFrameRef = useRef<HTMLDivElement>(null);
  const noticeRef = useRef<HTMLParagraphElement>(null);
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

  const openSea = useOpenSea({
    board,
    seaRef,
    boardFrameRef,
    noticeRef,
    noticeShown: shownSeparatedGroupCount !== null,
  });

  return (
    <GamePlayFrame
      progress={progress}
      result={result}
      title={BRIDGES_DISPLAY_NAME}
      background={<BridgesGround />}
      groundDesign={bridgesGroundDesign}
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
      <div
        // 待ったの下は、高さ659pxのスマートフォンの画面で23px（1.4375rem）空ける。画面の高さが636px（39.75rem）になるまでに、盤面へ高さを渡して0にする。
        // 島の左右は24px空ける。マスの多い盤面は橋を押し分けにくいので、外側の指を受ける余白を画面の端から8pxまで広げ、その分だけマスを大きくする。
        className="contents [--bridges-board-top-clearance:1.875rem] [--bridges-footer-height:calc(6.5rem+clamp(0rem,100svh-39.75rem,1.4375rem))] [--bridges-island-span:min(max(100cqw-3rem,(100cqw-1rem)/var(--bridges-view-ratio)),100cqh)]"
        style={
          {
            "--bridges-view-ratio": view.width / getIslandSpan(board),
          } as CSSProperties
        }
      >
        <main className="relative flex min-h-0 flex-1 items-center justify-center pt-(--bridges-board-top-clearance) [container-type:size]">
          <div
            ref={seaRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-7 -bottom-(--bridges-footer-height)"
          />
          <div
            ref={boardFrameRef}
            // 盤面は、外周の島の外側にも指を受ける余白を持つ。
            className="relative aspect-square w-[calc(var(--bridges-island-span)*var(--bridges-view-ratio))] shrink-0"
          >
            <BridgesBoard
              board={board}
              bridges={bridges}
              islandStatuses={islandStatuses}
              edgeNotice={edgeNotice}
              clearing={progress === "clearing"}
              solved={progress !== "playing"}
              interactionDisabled={progress !== "playing"}
              sea={openSea ?? "none"}
              // 盤面は第2引数に押し方を渡すので、プレイの第2引数（回す向き）へ流さないよう包む。
              onCycleEdge={(edge) => onCycleEdge(edge)}
              onCycleEdgeBackward={(edge) => onCycleEdge(edge, "backward")}
              onClearAnimationComplete={onClearAnimationComplete}
            />
          </div>
          <BridgesStatusAnnouncement
            board={board}
            notice={edgeNotice}
            solved={progress !== "playing"}
            separatedGroupCount={shownSeparatedGroupCount}
          />
        </main>
        <footer className="relative h-(--bridges-footer-height) shrink-0 px-4">
          {/* 一言の有無で待ったのボタンと盤面を動かさないよう、一言の場所を空けておく。 */}
          <div className="flex h-12 items-end justify-center">
            {shownSeparatedGroupCount !== null && (
              <BridgesSeparationNotice
                ref={noticeRef}
                groupCount={shownSeparatedGroupCount}
              />
            )}
          </div>
          <div className="flex h-14 items-center justify-center">
            <UndoButton disabled={!canUndo} onUndo={onUndo} />
          </div>
        </footer>
      </div>
    </GamePlayFrame>
  );
}

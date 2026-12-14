import { useState } from "react";

import { GamePlayFrame } from "@/components/GamePlayFrame";
import { UndoButton } from "@/components/UndoButton";
import type {
  GamePlayScreenProps,
  RestartableGamePlayScreenProps,
  UndoableGamePlayScreenProps,
} from "@/games/play";
import type { SolitaireDifficulty } from "@/games/solitaire/difficulty";
import { SOLITAIRE_DISPLAY_NAME } from "@/games/solitaire/display-name";
import type {
  SolitaireOperation,
  SolitaireResult,
} from "@/games/solitaire/play/use-solitaire-play";
import type { SolitairePile } from "@/games/solitaire/puzzle/pile-selection";
import type { SolitaireSource } from "@/games/solitaire/puzzle/rules";
import type { SolitaireState } from "@/games/solitaire/puzzle/state";
import { SolitaireBoard } from "@/games/solitaire/ui/board/SolitaireBoard";
import { SolitaireResultScreen } from "@/games/solitaire/ui/result/SolitaireResultScreen";
import { SolitaireGround } from "@/games/solitaire/ui/SolitaireGround";
import { SolitaireStuckNotice } from "@/games/solitaire/ui/SolitaireStuckNotice";
import { SolitaireUndoBar } from "@/games/solitaire/ui/SolitaireUndoBar";
import { SOLITAIRE_RETRACTED_MOVE_LABEL } from "@/games/solitaire/ui/score-vocabulary";
import { solitaireGroundDesign } from "@/games/solitaire/ui/solitaire-ground-design";
import { useSolitaireSoundEffects } from "@/games/solitaire/ui/use-solitaire-sound-effects";

type SolitairePlayProps = GamePlayScreenProps<
  SolitaireDifficulty,
  SolitaireResult
> &
  RestartableGamePlayScreenProps &
  UndoableGamePlayScreenProps & {
    state: SolitaireState;
    retractedMoveCount: number;
    selectedSource: SolitaireSource | null;
    operation: SolitaireOperation | null;
    isStuck: boolean;
    becameStuckByLastMove: boolean;
    onSelectPile: (pile: SolitairePile) => void;
  };

export function SolitairePlay({
  difficulty,
  progress,
  elapsedMs,
  result,
  recordFeedback,
  state,
  retractedMoveCount,
  selectedSource,
  operation,
  isStuck,
  becameStuckByLastMove,
  onSelectPile,
  canUndo,
  onUndo,
  canRestart,
  onRestart,
  onReplay,
  onStartNewProblem,
  onClearAnimationComplete,
  onOpenGameHome,
  onBackToAppHome,
  onOpenHowToPlay,
  onOpenDiagnostics,
  renderSettingsDialog,
}: SolitairePlayProps) {
  const [cardsMoving, setCardsMoving] = useState(false);
  const [stockPreviewVisible, setStockPreviewVisible] = useState(false);
  useSolitaireSoundEffects(operation, progress, selectedSource);
  const showStuckNotice = isStuck && !(cardsMoving && becameStuckByLastMove);
  return (
    <GamePlayFrame
      progress={progress}
      result={result}
      title={SOLITAIRE_DISPLAY_NAME}
      background={<SolitaireGround />}
      groundDesign={solitaireGroundDesign}
      metrics={[
        { type: "elapsed-time", elapsedMs },
        {
          type: "count",
          label: SOLITAIRE_RETRACTED_MOVE_LABEL,
          count: retractedMoveCount,
          // 盤面を戻すと戻していない手がまとめて加わり、100手に届くので、3桁の幅を取っておく。
          reservedDigits: 3,
        },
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
        <SolitaireResultScreen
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
      {/* 盤面は寸法を自分で測って札の大きさを決めるので、余白は盤面の側で取る。 */}
      {/* 低い画面では、札の大きさと、長い列で札をずらす幅が高さで決まるので、上下の余白を詰める。持ち上げた札の影が切れないよう、下の余白は操作の段に重ねる。 */}
      <main className="flex min-h-0 flex-1 flex-col -mb-4 overflow-hidden pt-2 pb-4 [@media(max-aspect-ratio:1/2)]:mb-0 [@media(max-aspect-ratio:1/2)]:pt-3.5">
        <SolitaireBoard
          state={state}
          selectedSource={selectedSource}
          operation={operation}
          interactionDisabled={progress !== "playing"}
          onSelectPile={onSelectPile}
          stockPreview={{
            visible: stockPreviewVisible,
            onToggle: () => setStockPreviewVisible((visible) => !visible),
          }}
          onCardMotionActivityChange={setCardsMoving}
          onClearAnimationComplete={onClearAnimationComplete}
        />
      </main>
      <footer className="shrink-0 px-2 pb-3 max-sm:pb-play-controls">
        <SolitaireUndoBar notice={showStuckNotice && <SolitaireStuckNotice />}>
          <UndoButton disabled={!canUndo} onUndo={onUndo} />
        </SolitaireUndoBar>
      </footer>
    </GamePlayFrame>
  );
}

import { M, MemoTrial, UndoTrial } from "@/components/MemoTrial";
import { useRef } from "react";
import { GamePlayFrame } from "@/components/GamePlayFrame";
import { PlayToolButton } from "@/components/PlayToolButton";
import { UndoButton } from "@/components/UndoButton";
import type {
  GamePlayScreenProps,
  RestartableGamePlayScreenProps,
  UndoableGamePlayScreenProps,
} from "@/games/play";
import { MEMO_INPUT_LABEL } from "@/games/play-vocabulary";
import type { SkyscrapersDifficulty } from "@/games/skyscrapers/difficulty";
import { SKYSCRAPERS_DISPLAY_NAME } from "@/games/skyscrapers/display-name";
import type {
  SkyscrapersOperation,
  SkyscrapersResult,
} from "@/games/skyscrapers/play/use-skyscrapers-play";
import type { SkyscrapersViewpoint } from "@/games/skyscrapers/puzzle/board";
import type { SkyscrapersCityView } from "@/games/skyscrapers/session/city-view";
import type { SkyscrapersInputMode } from "@/games/skyscrapers/session/session";
import { SkyscrapersClearAnimation } from "@/games/skyscrapers/ui/board/clear/SkyscrapersClearAnimation";
import type { SkyscrapersKeyCommand } from "@/games/skyscrapers/ui/board/keyboard-input";
import { SkyscrapersBoard } from "@/games/skyscrapers/ui/board/SkyscrapersBoard";
import { SkyscrapersResultScreen } from "@/games/skyscrapers/ui/result/SkyscrapersResultScreen";
import { SkyscrapersGround } from "@/games/skyscrapers/ui/SkyscrapersGround";
import { SkyscrapersHeightPad } from "@/games/skyscrapers/ui/SkyscrapersHeightPad";
import { SKYSCRAPERS_RETRACTION_LABEL } from "@/games/skyscrapers/ui/score-vocabulary";
import { skyscrapersGroundDesign } from "@/games/skyscrapers/ui/skyscrapers-ground-design";
import { useHeightKeys } from "@/games/skyscrapers/ui/use-height-keys";
import { useSkyscrapersSoundEffects } from "@/games/skyscrapers/ui/use-skyscrapers-sound-effects";

type SkyscrapersPlayProps = GamePlayScreenProps<
  SkyscrapersDifficulty,
  SkyscrapersResult
> &
  RestartableGamePlayScreenProps &
  UndoableGamePlayScreenProps & {
    city: SkyscrapersCityView;
    selectedCellIndex: number | null;
    inputMode: SkyscrapersInputMode;
    canInputHeight: boolean;
    retractionCount: number;
    operation: SkyscrapersOperation | null;
    onSelectCell: (cellIndex: number) => void;
    onViewFrom: (viewpoint: SkyscrapersViewpoint) => void;
    onInputHeight: (height: number) => void;
    onClearLot: () => void;
    onToggleMemoInput: () => void;
  };

export function SkyscrapersPlay({
  difficulty,
  progress,
  elapsedMs,
  result,
  recordFeedback,
  city,
  selectedCellIndex,
  inputMode,
  canInputHeight,
  retractionCount,
  operation,
  onSelectCell,
  onViewFrom,
  onInputHeight,
  onClearLot,
  onToggleMemoInput,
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
}: SkyscrapersPlayProps) {
  const playAreaRef = useRef<HTMLElement>(null);
  const playing = progress === "playing";

  function handleKeyCommand(command: SkyscrapersKeyCommand): void {
    switch (command.type) {
      case "height":
        onInputHeight(command.height);
        return;
      case "clear":
        onClearLot();
        return;
      case "toggle-memo":
        onToggleMemoInput();
        return;
    }
  }

  useHeightKeys({
    areaRef: playAreaRef,
    enabled: playing,
    receivesUnfocused: true,
    size: city.size,
    onCommand: handleKeyCommand,
  });

  useSkyscrapersSoundEffects(operation, progress, city.size);

  return (
    <GamePlayFrame
      ref={playAreaRef}
      progress={progress}
      result={result}
      title={SKYSCRAPERS_DISPLAY_NAME}
      background={<SkyscrapersGround />}
      groundDesign={skyscrapersGroundDesign}
      metrics={[
        {
          type: "count",
          label: SKYSCRAPERS_RETRACTION_LABEL,
          count: retractionCount,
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
        <SkyscrapersResultScreen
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
      <div className="mx-auto flex min-h-0 w-full max-w-172 flex-1 flex-col px-2 pb-1 max-sm:-mt-5 max-sm:pb-play-controls lg:landscape:max-w-none lg:landscape:flex-row lg:landscape:items-center lg:landscape:justify-center lg:landscape:gap-8 lg:landscape:px-8 lg:landscape:pb-6">
        {/* 高さが足りないときは、盤面より先に、盤面の上と下の間を縮める。 */}
        <div className="shrink-9999 basis-6 max-sm:basis-3.5 lg:landscape:hidden" />
        <main className="aspect-square min-h-0 w-full max-sm:my-auto lg:landscape:h-full lg:landscape:w-auto lg:landscape:min-w-0">
          <SkyscrapersClearAnimation
            active={progress === "clearing"}
            citySize={city.size}
            onComplete={onClearAnimationComplete}
          >
            <SkyscrapersBoard
              city={city}
              selectedCellIndex={selectedCellIndex}
              operation={operation}
              interactionDisabled={!playing}
              completed={!playing}
              keyboardAreaRef={playAreaRef}
              onSelectCell={onSelectCell}
              onViewFrom={onViewFrom}
            />
          </SkyscrapersClearAnimation>
        </main>
        {/* 下の外の数字を押そうとして、高さを押してしまわないよう離す。 */}
        <div className="min-h-3.5 shrink-9999 basis-8 max-sm:basis-3.5 lg:landscape:hidden" />
        <footer className="mx-auto flex w-full max-w-164 shrink-0 flex-col gap-play-groups px-7 lg:landscape:mx-0 lg:landscape:w-44 lg:landscape:px-0">
          <SkyscrapersHeightPad
            size={city.size}
            selectedLot={
              selectedCellIndex === null
                ? null
                : (city.lots[selectedCellIndex] ?? null)
            }
            inputMode={inputMode}
            disabled={!canInputHeight}
            besideBoardOnWideScreen
            onInputHeight={onInputHeight}
          />
          <div className="flex min-h-12 items-center justify-between">
            {M === "now" ? (<>
            <UndoButton disabled={!canUndo} onUndo={onUndo} />
            <div className="w-1/4 lg:landscape:w-24">
              <PlayToolButton
                active={inputMode === "memo"}
                disabled={!playing}
                onClick={onToggleMemoInput}
              >
                {MEMO_INPUT_LABEL}
              </PlayToolButton>
            </div>
            </>) : (<>
              <UndoTrial disabled={!canUndo} onUndo={onUndo} />
              <MemoTrial on={inputMode === "memo"} disabled={!playing} onToggle={onToggleMemoInput} />
            </>)}
          </div>
        </footer>
      </div>
    </GamePlayFrame>
  );
}

import { useRef, useState } from "react";
import { GamePlayFrame } from "@/components/GamePlayFrame";
import type { Kana } from "@/games/kana";
import type { GamePlayScreenProps } from "@/games/play";
import type { WadoKaichinDifficulty } from "@/games/wado-kaichin/difficulty";
import type {
  WadoKaichinOperation,
  WadoKaichinResult,
} from "@/games/wado-kaichin/play/use-wado-kaichin-play";
import type { WadoKaichinReadingDraft } from "@/games/wado-kaichin/puzzle/reading-draft";
import type {
  WadoKaichinPlace,
  WadoKaichinSurroundings,
} from "@/games/wado-kaichin/puzzle/rules";
import { WadoKaichinCoin } from "@/games/wado-kaichin/ui/board/WadoKaichinCoin";
import { ReadingPanel } from "@/games/wado-kaichin/ui/reading/ReadingPanel";
import { useReadingKeyboard } from "@/games/wado-kaichin/ui/reading/use-reading-keyboard";
import { WadoKaichinResultScreen } from "@/games/wado-kaichin/ui/result/WadoKaichinResultScreen";
import { useWadoKaichinSoundEffects } from "@/games/wado-kaichin/ui/use-wado-kaichin-sound-effects";
import { wadoKaichinGameIdentity } from "@/games/wado-kaichin/ui/wado-kaichin-game-identity";

type WadoKaichinPlayProps = GamePlayScreenProps<
  WadoKaichinDifficulty,
  WadoKaichinResult
> & {
  surroundings: WadoKaichinSurroundings;
  center: string | null;
  matchedPlaces: readonly WadoKaichinPlace[];
  operation: WadoKaichinOperation | null;
  draft: WadoKaichinReadingDraft;
  candidates: readonly string[];
  onPressKana: (kana: Kana) => void;
  onTypeRomaji: (letter: string) => void;
  onChangeKanaForm: () => void;
  onEraseKana: () => void;
  onPlaceKanji: (kanji: string) => void;
};

export function WadoKaichinPlay({
  difficulty,
  progress,
  elapsedMs,
  result,
  recordFeedback,
  surroundings,
  center,
  matchedPlaces,
  operation,
  draft,
  candidates,
  onPressKana,
  onTypeRomaji,
  onChangeKanaForm,
  onEraseKana,
  onPlaceKanji,
  onReplay,
  onClearAnimationComplete,
  onStartNewProblem,
  onOpenGameHome,
  onBackToAppHome,
  onOpenHowToPlay,
  onOpenDiagnostics,
  renderSettingsDialog,
}: WadoKaichinPlayProps) {
  const playAreaRef = useRef<HTMLElement>(null);
  const candidatesRef = useRef<HTMLDivElement>(null);
  /** リセットした回数。選んだ行のキーも、始めた直後に戻す。 */
  const [replayCount, setReplayCount] = useState(0);
  const interactionDisabled = progress !== "playing";
  useWadoKaichinSoundEffects(operation, progress);
  useReadingKeyboard({
    areaRef: playAreaRef,
    candidatesRef,
    disabled: interactionDisabled,
    onTypeRomaji,
    onErase: onEraseKana,
  });

  function handleReplay(): void {
    setReplayCount((count) => count + 1);
    onReplay();
  }

  return (
    <GamePlayFrame
      ref={playAreaRef}
      progress={progress}
      result={result}
      game={wadoKaichinGameIdentity}
      metrics={[{ type: "elapsed-time", elapsedMs }]}
      onReplay={handleReplay}
      onStartNewProblem={onStartNewProblem}
      onOpenGameHome={onOpenGameHome}
      onBackToAppHome={onBackToAppHome}
      onOpenHowToPlay={onOpenHowToPlay}
      onOpenDiagnostics={onOpenDiagnostics}
      renderSettingsDialog={renderSettingsDialog}
      renderResultScreen={(clearedResult) => (
        <WadoKaichinResultScreen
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
      <div className="flex min-h-0 flex-1 flex-col lg:landscape:flex-row lg:landscape:items-center lg:landscape:justify-center lg:landscape:gap-10 lg:landscape:px-8 lg:landscape:pb-6">
        <main className="mx-6 mb-play-groups flex min-h-0 flex-1 items-center justify-center [container-type:size] lg:landscape:mx-0 lg:landscape:mb-0 lg:landscape:h-full lg:landscape:max-w-160">
          <div className="size-[min(100cqw,100cqh)]">
            <WadoKaichinCoin
              surroundings={surroundings}
              center={center}
              matchedPlaces={matchedPlaces}
              clearing={progress === "clearing"}
              onClearAnimationComplete={onClearAnimationComplete}
            />
          </div>
        </main>
        {/* 左右の端を硬貨にそろえない。硬貨の大きさは画面の高さで決まり、幅を合わせるとキーが狭くなって押しにくい。 */}
        <footer className="mx-auto w-full max-w-md shrink-0 px-6 pb-play-controls lg:landscape:mx-0 lg:landscape:w-[40vw] lg:landscape:p-0">
          <ReadingPanel
            key={replayCount}
            draft={draft}
            candidates={candidates}
            placedKanji={center}
            disabled={interactionDisabled}
            ended={interactionDisabled}
            candidatesRef={candidatesRef}
            onPressKana={onPressKana}
            onChangeKanaForm={onChangeKanaForm}
            onErase={onEraseKana}
            onChooseKanji={onPlaceKanji}
          />
        </footer>
      </div>
    </GamePlayFrame>
  );
}

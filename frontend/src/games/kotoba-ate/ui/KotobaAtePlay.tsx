import { useRef } from "react";
import { GamePlayFrame } from "@/components/GamePlayFrame";
import type { KotobaAteDifficulty } from "@/games/kotoba-ate/difficulty";
import { KOTOBA_ATE_DISPLAY_NAME } from "@/games/kotoba-ate/display-name";
import type { KotobaAteOperation } from "@/games/kotoba-ate/play/kotoba-ate-play-state";
import type { KotobaAteResult } from "@/games/kotoba-ate/play/use-kotoba-ate-play";
import type { KotobaAteKana } from "@/games/kotoba-ate/puzzle/kana";
import type {
  KotobaAteMark,
  KotobaAteMarkedWord,
} from "@/games/kotoba-ate/puzzle/rules";
import { KOTOBA_ATE_WORD_LENGTH } from "@/games/kotoba-ate/puzzle/word";
import { getKotobaAteBoardNotice } from "@/games/kotoba-ate/ui/board/board-notice";
import { KotobaAteClearAnimation } from "@/games/kotoba-ate/ui/board/clear/KotobaAteClearAnimation";
import { KotobaAteBoard } from "@/games/kotoba-ate/ui/board/KotobaAteBoard";
import { ExhaustedNotice } from "@/games/kotoba-ate/ui/ExhaustedNotice";
import { KotobaAteGround } from "@/games/kotoba-ate/ui/KotobaAteGround";
import { KotobaAteKeyboard } from "@/games/kotoba-ate/ui/keyboard/KotobaAteKeyboard";
import { useKotobaAteInput } from "@/games/kotoba-ate/ui/keyboard/use-kotoba-ate-input";
import { KotobaAteResultScreen } from "@/games/kotoba-ate/ui/result/KotobaAteResultScreen";
import type { GamePlayScreenProps } from "@/games/play";
import { cn } from "@/lib/utils";

type KotobaAtePlayProps = GamePlayScreenProps<
  KotobaAteDifficulty,
  KotobaAteResult
> & {
  markedWords: readonly KotobaAteMarkedWord[];
  kanaMarks: ReadonlyMap<KotobaAteKana, KotobaAteMark>;
  draft: string;
  exhausted: boolean;
  answerSpelling: string;
  operation: KotobaAteOperation | null;
  waitingForDictionary: boolean;
  onAppendKana: (kana: string) => void;
  onEraseKana: () => void;
  onChangeLastKanaForm: () => void;
  onSubmitDraft: () => void;
};

export function KotobaAtePlay({
  difficulty,
  progress,
  elapsedMs,
  result,
  recordFeedback,
  markedWords,
  kanaMarks,
  draft,
  exhausted,
  answerSpelling,
  operation,
  waitingForDictionary,
  onAppendKana,
  onEraseKana,
  onChangeLastKanaForm,
  onSubmitDraft,
  onReplay,
  onClearAnimationComplete,
  onStartNewProblem,
  onOpenGameHome,
  onBackToAppHome,
  onOpenHowToPlay,
  onOpenDiagnostics,
  renderSettingsDialog,
}: KotobaAtePlayProps) {
  const playAreaRef = useRef<HTMLElement>(null);
  const interactionDisabled = progress !== "playing" || exhausted;
  const cleared = progress !== "playing";
  const input = useKotobaAteInput({
    draft,
    disabled: interactionDisabled,
    keyboardAreaRef: playAreaRef,
    onAppendKana,
    onEraseKana,
    onChangeLastKanaForm,
    onSubmit: onSubmitDraft,
  });

  function handleReplay() {
    input.discardPending();
    onReplay();
  }

  return (
    <GamePlayFrame
      ref={playAreaRef}
      progress={progress}
      result={result}
      title={KOTOBA_ATE_DISPLAY_NAME}
      background={<KotobaAteGround />}
      metrics={[{ type: "elapsed-time", elapsedMs }]}
      onReplay={handleReplay}
      onStartNewProblem={onStartNewProblem}
      onOpenGameHome={onOpenGameHome}
      onBackToAppHome={onBackToAppHome}
      onOpenHowToPlay={onOpenHowToPlay}
      onOpenDiagnostics={onOpenDiagnostics}
      renderSettingsDialog={renderSettingsDialog}
      renderResultScreen={(clearedResult) => (
        <KotobaAteResultScreen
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
      <main className="flex min-h-0 flex-1 items-center justify-center px-3 [container-type:size]">
        <KotobaAteClearAnimation
          active={progress === "clearing"}
          onComplete={onClearAnimationComplete}
        >
          <KotobaAteBoard
            markedWords={markedWords}
            draft={draft}
            pendingRomaji={input.pendingRomaji}
            acceptsInput={!interactionDisabled}
            notice={getKotobaAteBoardNotice({
              operation,
              waitingForDictionary,
              clearedAnswerSpelling: cleared ? answerSpelling : null,
            })}
            cleared={cleared}
          />
        </KotobaAteClearAnimation>
      </main>
      <footer className="mx-auto grid w-full max-w-md shrink-0 px-3 py-2 [&>*]:[grid-area:1/1]">
        <div className={cn(exhausted && "invisible")}>
          <KotobaAteKeyboard
            kanaMarks={kanaMarks}
            disabled={interactionDisabled}
            submitReady={draft.length === KOTOBA_ATE_WORD_LENGTH}
            onPressKana={input.pressKana}
            onChangeForm={input.changeForm}
            onErase={input.erase}
            onSubmit={input.submit}
          />
        </div>
        {exhausted ? (
          <ExhaustedNotice
            onReplay={handleReplay}
            onStartNewProblem={onStartNewProblem}
          />
        ) : null}
      </footer>
    </GamePlayFrame>
  );
}

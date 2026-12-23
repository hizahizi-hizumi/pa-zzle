import { useMemo, useRef } from "react";
import { GamePlayFrame } from "@/components/GamePlayFrame";
import type { KotobaAteDifficulty } from "@/games/kotoba-ate/difficulty";
import { KOTOBA_ATE_DISPLAY_NAME } from "@/games/kotoba-ate/display-name";
import type { KotobaAteOperation } from "@/games/kotoba-ate/play/kotoba-ate-play-state";
import type { KotobaAteResult } from "@/games/kotoba-ate/play/use-kotoba-ate-play";
import {
  collectKotobaAteKanaMarks,
  type KotobaAteMarkedWord,
} from "@/games/kotoba-ate/puzzle/rules";
import { getKotobaAteBoardNotice } from "@/games/kotoba-ate/ui/board/board-notice";
import { REVEAL_SETTLED_MS } from "@/games/kotoba-ate/ui/board/board-timing";
import { KotobaAteClearAnimation } from "@/games/kotoba-ate/ui/board/clear/KotobaAteClearAnimation";
import { KotobaAteBoard } from "@/games/kotoba-ate/ui/board/KotobaAteBoard";
import { useWordReveal } from "@/games/kotoba-ate/ui/board/use-word-reveal";
import { KotobaAteGround } from "@/games/kotoba-ate/ui/KotobaAteGround";
import { KotobaAteKeyboard } from "@/games/kotoba-ate/ui/keyboard/KotobaAteKeyboard";
import { useKotobaAteInput } from "@/games/kotoba-ate/ui/keyboard/use-kotoba-ate-input";
import { KotobaAteResultScreen } from "@/games/kotoba-ate/ui/result/KotobaAteResultScreen";
import { useKotobaAteSoundEffects } from "@/games/kotoba-ate/ui/use-kotoba-ate-sound-effects";
import type { GamePlayScreenProps } from "@/games/play";

type KotobaAtePlayProps = GamePlayScreenProps<
  KotobaAteDifficulty,
  KotobaAteResult
> & {
  markedWords: readonly KotobaAteMarkedWord[];
  draft: string;
  exhausted: boolean;
  answerSpelling: string;
  operation: KotobaAteOperation | null;
  latestSubmissionId: number | null;
  waitingForDictionary: boolean;
  draftReplaceable: boolean;
  onPrepareForKana: () => void;
  onAppendKana: (kana: string) => void;
  onEraseKana: () => void;
  onChangeLastKanaForm: () => void;
  onSubmitDraft: () => void;
};

// キーの色が、まだめくれていない文字の結果を先に見せないようにする。
function concealLatestMarks(
  markedWords: readonly KotobaAteMarkedWord[],
  revealedKanaCount: number,
): readonly KotobaAteMarkedWord[] {
  const latest = markedWords.at(-1);
  return latest === undefined
    ? markedWords
    : [
        ...markedWords.slice(0, -1),
        {
          word: latest.word.slice(0, revealedKanaCount),
          marks: latest.marks.slice(0, revealedKanaCount),
        },
      ];
}

export function KotobaAtePlay({
  difficulty,
  progress,
  elapsedMs,
  result,
  recordFeedback,
  markedWords,
  draft,
  exhausted,
  answerSpelling,
  operation,
  latestSubmissionId,
  waitingForDictionary,
  draftReplaceable,
  onPrepareForKana,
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
  const reveal = useWordReveal(latestSubmissionId);
  const kanaMarks = useMemo(
    () =>
      collectKotobaAteKanaMarks(
        concealLatestMarks(markedWords, reveal.revealedKanaCount),
      ),
    [markedWords, reveal.revealedKanaCount],
  );
  const ended = exhausted && reveal.settled;
  useKotobaAteSoundEffects(operation, progress);
  const input = useKotobaAteInput({
    draft,
    draftReplaceable,
    disabled: interactionDisabled,
    keyboardAreaRef: playAreaRef,
    onPrepareForKana,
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
          startDelayMs={REVEAL_SETTLED_MS}
          onComplete={onClearAnimationComplete}
        >
          <KotobaAteBoard
            markedWords={markedWords}
            latestWordRevealed={reveal.settled}
            draft={draft}
            pendingRomaji={input.pendingRomaji}
            interactionDisabled={interactionDisabled}
            operation={operation}
            notice={getKotobaAteBoardNotice({
              operation,
              waitingForDictionary,
              ended,
            })}
            clearedAnswerSpelling={
              progress === "playing" ? null : answerSpelling
            }
          />
        </KotobaAteClearAnimation>
      </main>
      <footer className="mx-auto w-full max-w-md shrink-0 px-3 pt-2 pb-1">
        <KotobaAteKeyboard
          kanaMarks={kanaMarks}
          draft={draft}
          interactionDisabled={interactionDisabled}
          ended={ended}
          onPressKana={input.pressKana}
          onChangeForm={input.changeForm}
          onErase={input.erase}
          onSubmit={input.submit}
          onReplay={handleReplay}
          onStartNewProblem={onStartNewProblem}
        />
      </footer>
    </GamePlayFrame>
  );
}

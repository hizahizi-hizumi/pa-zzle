import { useEffect, useRef, useState } from "react";
import { GamePlayFrame } from "@/components/GamePlayFrame";
import type { KotobaAteDifficulty } from "@/games/kotoba-ate/difficulty";
import { KOTOBA_ATE_DISPLAY_NAME } from "@/games/kotoba-ate/display-name";
import type { KotobaAteOperation } from "@/games/kotoba-ate/play/kotoba-ate-play-state";
import type { KotobaAteResult } from "@/games/kotoba-ate/play/use-kotoba-ate-play";
import { finishKotobaAteRomaji } from "@/games/kotoba-ate/puzzle/romaji";
import type { KotobaAteMarkedWord } from "@/games/kotoba-ate/puzzle/rules";
import { KOTOBA_ATE_WORD_LENGTH } from "@/games/kotoba-ate/puzzle/word";
import { getKotobaAteBoardNotice } from "@/games/kotoba-ate/ui/board/board-notice";
import { REVEAL_SETTLED_MS } from "@/games/kotoba-ate/ui/board/board-timing";
import { KotobaAteClearAnimation } from "@/games/kotoba-ate/ui/board/clear/KotobaAteClearAnimation";
import { KotobaAteBoard } from "@/games/kotoba-ate/ui/board/KotobaAteBoard";
import { useRevealedKanaMarks } from "@/games/kotoba-ate/ui/board/use-revealed-kana-marks";
import { KotobaAteGround } from "@/games/kotoba-ate/ui/KotobaAteGround";
import { ActionKey } from "@/games/kotoba-ate/ui/keyboard/KotobaAteKeyboard/ActionKey";
import { EndedKeys } from "@/games/kotoba-ate/ui/keyboard/KotobaAteKeyboard/EndedKeys";
import { useReleaseHandlers } from "@/games/kotoba-ate/ui/keyboard/key-press";
import { useKotobaAteInput } from "@/games/kotoba-ate/ui/keyboard/use-kotoba-ate-input";
import { useFitAboveKeyboard } from "@/games/kotoba-ate/ui/native-input/use-fit-above-keyboard";
import { useNativeKanaInput } from "@/games/kotoba-ate/ui/native-input/use-native-kana-input";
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

const focusNotice = { text: "盤面を押して入力", conveyedByMotion: false };

function usesTouchKeyboard(): boolean {
  return window.matchMedia?.("(pointer: coarse)").matches ?? false;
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
  const fieldRef = useRef<HTMLInputElement>(null);
  const [fieldFocused, setFieldFocused] = useState(false);
  const interactionDisabled = progress !== "playing" || exhausted;
  const { reveal } = useRevealedKanaMarks(markedWords, latestSubmissionId);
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

  const nativeInput = useNativeKanaInput({
    fieldRef,
    draft,
    draftReplaceable,
    disabled: interactionDisabled,
    onPrepareForKana,
    onAppendKana,
    onEraseKana,
    onSubmit: onSubmitDraft,
  });
  useFitAboveKeyboard(playAreaRef);
  const pendingRomaji = fieldFocused
    ? nativeInput.pending
    : input.pendingRomaji;
  const complete =
    draft.length + finishKotobaAteRomaji(pendingRomaji).length ===
    KOTOBA_ATE_WORD_LENGTH;
  const waitsForFocus =
    !fieldFocused && !interactionDisabled && usesTouchKeyboard();
  const submitHandlers = useReleaseHandlers(function submit() {
    if (fieldFocused) {
      nativeInput.submit();
    } else {
      input.submit();
      focusField();
    }
  });

  useEffect(() => {
    if (interactionDisabled) {
      fieldRef.current?.blur();
    }
  }, [interactionDisabled]);

  // iOS は、押した操作の中でフォーカスしたときだけキーボードを出す。
  function focusField() {
    if (usesTouchKeyboard()) {
      fieldRef.current?.focus({ preventScroll: true });
    }
  }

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
      <main
        className="relative flex min-h-0 flex-1 items-center justify-center px-3 [container-type:size]"
        onClick={focusField}
      >
        <input
          ref={fieldRef}
          type="text"
          aria-label="言葉を入力"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          enterKeyHint="go"
          defaultValue={draft}
          onFocus={() => {
            input.discardPending();
            setFieldFocused(true);
          }}
          onBlur={() => setFieldFocused(false)}
          // 16px より小さいと、iOS がフォーカスした時に画面を拡大する。
          className="pointer-events-none absolute top-0 left-1/2 h-6 w-px text-[16px] caret-transparent opacity-0"
          {...nativeInput.fieldProps}
        />
        <KotobaAteClearAnimation
          active={progress === "clearing"}
          startDelayMs={REVEAL_SETTLED_MS}
          onComplete={onClearAnimationComplete}
        >
          <KotobaAteBoard
            markedWords={markedWords}
            latestWordRevealed={reveal.settled}
            draft={draft}
            pendingRomaji={pendingRomaji}
            interactionDisabled={interactionDisabled}
            operation={operation}
            notice={
              getKotobaAteBoardNotice({
                operation,
                waitingForDictionary,
                ended,
              }) ?? (waitsForFocus ? focusNotice : null)
            }
            clearedAnswerSpelling={
              progress === "playing" ? null : answerSpelling
            }
          />
        </KotobaAteClearAnimation>
      </main>
      <footer className="mx-auto w-full max-w-md shrink-0 px-3 pt-2 pb-2 [--action-height:2.75rem] [--key-text:1rem]">
        {ended ? (
          <EndedKeys
            onReplay={() => {
              handleReplay();
              focusField();
            }}
            onStartNewProblem={() => {
              onStartNewProblem();
              focusField();
            }}
          />
        ) : (
          <div className="grid">
            <ActionKey
              tone={complete ? "submit-ready" : "submit"}
              disabled={interactionDisabled}
              handlers={submitHandlers}
            >
              決定
            </ActionKey>
          </div>
        )}
      </footer>
    </GamePlayFrame>
  );
}

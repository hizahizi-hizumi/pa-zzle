import { useRef } from "react";
import { GamePlayFrame } from "@/components/GamePlayFrame";
import type { KotobaAteDifficulty } from "@/games/kotoba-ate/difficulty";
import { KOTOBA_ATE_DISPLAY_NAME } from "@/games/kotoba-ate/display-name";
import type { KotobaAteOperation } from "@/games/kotoba-ate/play/kotoba-ate-play-state";
import type { KotobaAteResult } from "@/games/kotoba-ate/play/use-kotoba-ate-play";
import {
  getChangeableKotobaAteKana,
  type KotobaAteDraft,
  type KotobaAteKanaSource,
  type KotobaAteSlots,
} from "@/games/kotoba-ate/puzzle/draft";
import type { KotobaAteKana } from "@/games/kotoba-ate/puzzle/kana";
import {
  KOTOBA_ATE_GUESS_LIMIT,
  type KotobaAteMarkedWord,
  listKotobaAteKnownKana,
} from "@/games/kotoba-ate/puzzle/rules";
import { getKotobaAteBoardNotice } from "@/games/kotoba-ate/ui/board/board-notice";
import { KotobaAteClearAnimation } from "@/games/kotoba-ate/ui/board/clear/KotobaAteClearAnimation";
import { KotobaAteBoard } from "@/games/kotoba-ate/ui/board/KotobaAteBoard";
import { KotobaAteGround } from "@/games/kotoba-ate/ui/KotobaAteGround";
import { KotobaAteKeyboard } from "@/games/kotoba-ate/ui/keyboard/KotobaAteKeyboard";
import {
  findKotobaAteRowIndex,
  kotobaAteKeyColumns,
} from "@/games/kotoba-ate/ui/keyboard/key-layout";
import { useKotobaAteInput } from "@/games/kotoba-ate/ui/keyboard/use-kotoba-ate-input";
import { kotobaAteGroundDesign } from "@/games/kotoba-ate/ui/kotoba-ate-ground-design";
import { KotobaAteResultScreen } from "@/games/kotoba-ate/ui/result/KotobaAteResultScreen";
import { useKotobaAteReply } from "@/games/kotoba-ate/ui/use-kotoba-ate-reply";
import { useKotobaAteSoundEffects } from "@/games/kotoba-ate/ui/use-kotoba-ate-sound-effects";
import type { GamePlayScreenProps } from "@/games/play";

type KotobaAtePlayProps = GamePlayScreenProps<
  KotobaAteDifficulty,
  KotobaAteResult
> & {
  openedKana: KotobaAteSlots;
  markedWords: readonly KotobaAteMarkedWord[];
  draft: KotobaAteDraft;
  exhausted: boolean;
  answerSpelling: string;
  operation: KotobaAteOperation | null;
  latestSubmissionId: number | null;
  draftReplaceable: boolean;
  selectedRowKana: KotobaAteKana;
  onSelectRow: (rowKana: KotobaAteKana) => void;
  onPrepareForKana: () => void;
  onPlaceKana: (kana: string, source: KotobaAteKanaSource) => void;
  onEraseKana: () => void;
  onChangeKanaForm: () => void;
  onChooseSlot: (index: number) => void;
  onSubmitDraft: () => void;
  onSubmitUnfinishedDraft: () => void;
  onReplyShown: () => void;
};

export function KotobaAtePlay({
  difficulty,
  progress,
  elapsedMs,
  result,
  recordFeedback,
  openedKana,
  markedWords,
  draft,
  exhausted,
  answerSpelling,
  operation,
  latestSubmissionId,
  draftReplaceable,
  selectedRowKana,
  onSelectRow,
  onPrepareForKana,
  onPlaceKana,
  onEraseKana,
  onChangeKanaForm,
  onChooseSlot,
  onSubmitDraft,
  onSubmitUnfinishedDraft,
  onReplyShown,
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
  const { reveal, finishReveal, kanaMarks } = useKotobaAteReply({
    openedKana,
    markedWords,
    submissionId: latestSubmissionId,
    operation,
    onShown: onReplyShown,
  });
  // 最後の1回で外れたことを、返事より先に、止まった入力で知らせない。
  const ended = exhausted && reveal.settled;
  const interactionDisabled = progress !== "playing" || ended;
  const cleared = progress !== "playing";
  useKotobaAteSoundEffects(operation, progress);
  const input = useKotobaAteInput({
    draft,
    knownKana: listKotobaAteKnownKana(markedWords, openedKana),
    draftReplaceable,
    replying: !reveal.settled,
    disabled: interactionDisabled,
    keyboardAreaRef: playAreaRef,
    onStartInput: finishReveal,
    onPrepareForKana,
    onPlaceKana,
    onEraseKana,
    onChangeKanaForm,
    onSubmit: onSubmitDraft,
    onSubmitUnfinished: onSubmitUnfinishedDraft,
  });

  function pressSlot(index: number) {
    if (!reveal.settled) {
      finishReveal();
      return;
    }
    input.discardPending();
    onChooseSlot(index);
  }

  function handleReplay() {
    input.discardPending();
    onReplay();
  }

  function handleStartNewProblem() {
    input.discardPending();
    onStartNewProblem();
  }

  return (
    <GamePlayFrame
      ref={playAreaRef}
      progress={progress}
      result={result}
      title={KOTOBA_ATE_DISPLAY_NAME}
      background={<KotobaAteGround />}
      groundDesign={kotobaAteGroundDesign}
      metrics={[{ type: "elapsed-time", elapsedMs }]}
      onReplay={handleReplay}
      onStartNewProblem={handleStartNewProblem}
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
          onReplay={handleReplay}
          onStartNewProblem={handleStartNewProblem}
          onOpenGameHome={onOpenGameHome}
          onOpenDiagnostics={onOpenDiagnostics}
        />
      )}
    >
      <KotobaAteClearAnimation
        active={progress === "clearing"}
        onComplete={onClearAnimationComplete}
      >
        <div className="flex min-h-0 flex-1 flex-col lg:landscape:flex-row lg:landscape:items-center lg:landscape:justify-center lg:landscape:gap-10 lg:landscape:px-8 lg:landscape:pb-6">
          <main className="mx-3 -mt-0.5 min-h-0 flex-1 [--notes-top-clearance:1.4375rem] [container-type:size] lg:landscape:mx-0 lg:landscape:mt-0 lg:landscape:h-full lg:landscape:max-w-160 lg:landscape:[--notes-top-clearance:0px]">
            <KotobaAteBoard
              openedKana={openedKana}
              markedWords={markedWords}
              reveal={reveal}
              draft={draft}
              pendingRomaji={input.pendingRomaji}
              interactionDisabled={interactionDisabled}
              operation={operation}
              notice={getKotobaAteBoardNotice({
                operation,
                ended,
                wordLength: openedKana.length,
              })}
              clearedAnswerSpelling={cleared ? answerSpelling : null}
              onPressSlot={pressSlot}
              onPressUnlocatedKana={input.pressUnlocatedKana}
            />
          </main>
          <footer className="mx-auto w-full max-w-md shrink-0 px-6 pb-[clamp(0.25rem,100svh-41.625rem,1.5625rem)] lg:landscape:mx-0 lg:landscape:w-[40vw] lg:landscape:p-0 2xl:landscape:max-w-2xl">
            <KotobaAteKeyboard
              kanaMarks={kanaMarks}
              changeableKana={getChangeableKotobaAteKana(draft)}
              rowSelection={{
                selectedRowIndex: findKotobaAteRowIndex(selectedRowKana),
                onSelectRow: (rowIndex) =>
                  onSelectRow(kotobaAteKeyColumns[rowIndex]![0]!),
              }}
              erasable={input.erasable}
              guessesLeft={KOTOBA_ATE_GUESS_LIMIT - markedWords.length}
              // 当たりだと返事より先に分からないよう、返事の間は「決定」の見え方を変えない。
              complete={
                input.complete && reveal.settled && !interactionDisabled
              }
              interactionDisabled={interactionDisabled}
              ended={ended}
              cleared={cleared}
              onPressKana={input.pressKana}
              onChangeForm={input.changeForm}
              onErase={input.erase}
              onSubmit={input.submit}
              onReplay={handleReplay}
              onStartNewProblem={handleStartNewProblem}
            />
          </footer>
        </div>
      </KotobaAteClearAnimation>
    </GamePlayFrame>
  );
}

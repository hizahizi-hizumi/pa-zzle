import { useEffect, useEffectEvent, useRef, useState } from "react";
import { GamePlayFrame } from "@/components/GamePlayFrame";
import { KOTOBA_ATE_DISPLAY_NAME } from "@/games/kotoba-ate/display-name";
import { isSmallKotobaAteKana } from "@/games/kotoba-ate/puzzle/kana";
import { KOTOBA_ATE_GUESS_LIMIT } from "@/games/kotoba-ate/puzzle/rules";
import { getKotobaAteBoardNotice } from "@/games/kotoba-ate/ui/board/board-notice";
import type { KotobaAtePlayProps } from "@/games/kotoba-ate/ui/KotobaAtePlay";
import { KotobaAteKeyboard } from "@/games/kotoba-ate/ui/keyboard/KotobaAteKeyboard";
import {
  findKotobaAteRowIndex,
  kotobaAteKeyColumns,
} from "@/games/kotoba-ate/ui/keyboard/key-layout";
import { useKotobaAteInput } from "@/games/kotoba-ate/ui/keyboard/use-kotoba-ate-input";
import { ConceptSwitch } from "@/games/kotoba-ate/ui/prototype/ConceptSwitch";
import {
  useRecall,
  useSlots,
} from "@/games/kotoba-ate/ui/prototype/use-recall";
import { KotobaAteResultScreen } from "@/games/kotoba-ate/ui/result/KotobaAteResultScreen";
import {
  playRecallSound,
  usePrepareRecallSounds,
} from "@/games/kotoba-ate/ui/use-kotoba-ate-sound-effects";
import "@/games/kotoba-ate/ui/prototype/recall.css";

const WORD_READ_MS = 2_300;

function Kana({ kana, className }: { kana: string; className?: string }) {
  return (
    <span
      className={className}
      data-small={isSmallKotobaAteKana(kana) || undefined}
    >
      {kana}
    </span>
  );
}

export function RecallPlay(props: KotobaAtePlayProps) {
  const {
    difficulty,
    progress,
    elapsedMs,
    result,
    recordFeedback,
    markedWords,
    exhausted,
    answerSpelling,
    operation,
    latestSubmissionId,
    waitingForDictionary,
    selectedRowKana,
    onSelectRow,
    onAppendKana,
    onEraseKana,
    onSubmitDraft,
    onReplay,
    onClearAnimationComplete,
    onStartNewProblem,
    onOpenGameHome,
    onBackToAppHome,
    onOpenHowToPlay,
    onOpenDiagnostics,
    renderSettingsDialog,
  } = props;
  const playAreaRef = useRef<HTMLElement>(null);
  const recall = useRecall({ markedWords, submissionId: latestSubmissionId });
  const slots = useSlots(
    recall.known,
    markedWords.map(({ word }) => word).join(),
  );
  const [flooded, setFlooded] = useState(false);
  const [shakes, setShakes] = useState(0);
  const [hiddenNoticeId, setHiddenNoticeId] = useState<number | null>(null);
  const disabled = progress !== "playing" || exhausted;
  const solved = progress !== "playing";
  const latest = markedWords.at(-1)!;
  const rejected = operation?.type === "rejected" ? operation : null;
  const noticed = rejected !== null && rejected.id !== hiddenNoticeId;
  const ended = exhausted && !recall.animating;
  const cursor = recall.animating || disabled ? null : slots.cursor;
  const missing = slots.word.filter((kana) => kana === null).length;
  usePrepareRecallSounds();

  function shake() {
    setShakes((count) => count + 1);
    playRecallSound("rejected");
  }

  const rejectedId = rejected?.id ?? null;
  const shakenId = useRef(rejectedId);
  const onRejected = useEffectEvent(shake);
  useEffect(() => {
    if (rejectedId !== null && shakenId.current !== rejectedId) {
      onRejected();
    }
    shakenId.current = rejectedId;
  }, [rejectedId]);

  useEffect(() => {
    if (ended) {
      playRecallSound("exhausted");
    }
  }, [ended]);

  const complete = useEffectEvent(onClearAnimationComplete);
  useEffect(() => {
    if (progress !== "clearing" || recall.animating) {
      return;
    }
    playRecallSound("word");
    const flood = window.setTimeout(() => setFlooded(true), 450);
    const timer = window.setTimeout(() => complete(), WORD_READ_MS);
    return () => {
      window.clearTimeout(flood);
      window.clearTimeout(timer);
      setFlooded(false);
    };
  }, [progress, recall.animating]);

  function hideNotice() {
    setHiddenNoticeId(rejectedId);
  }
  function placeKana(kana: string) {
    recall.finishReveal();
    if (slots.cursor === null && noticed) {
      slots.clear();
    }
    for (const letter of kana) {
      if (slots.place(letter)) {
        playRecallSound("typed");
      } else {
        shake();
      }
    }
    hideNotice();
  }

  const input = useKotobaAteInput({
    draft: "＿".repeat(
      slots.cursor === null && !noticed ? 4 : Math.min(3, 4 - missing),
    ),
    draftReplaceable: noticed,
    disabled,
    keyboardAreaRef: playAreaRef,
    onPrepareForKana: shake,
    onAppendKana: placeKana,
    onEraseKana() {
      recall.finishReveal();
      hideNotice();
      slots.erase();
    },
    onChangeLastKanaForm() {
      hideNotice();
      if (slots.changeForm()) {
        playRecallSound("changed");
      }
    },
    onSubmit() {
      if (missing > 0 || recall.animating) {
        shake();
        return;
      }
      for (let count = 0; count < 4; count += 1) {
        onEraseKana();
      }
      onAppendKana(slots.word.join(""));
      onSubmitDraft();
    },
  });

  function handleReplay() {
    input.discardPending();
    slots.clear();
    onReplay();
  }

  const notice = noticed
    ? getKotobaAteBoardNotice({ operation, waitingForDictionary, ended })
    : getKotobaAteBoardNotice({ operation: null, waitingForDictionary, ended });
  const left = KOTOBA_ATE_GUESS_LIMIT - (markedWords.length - 1);
  // 今の言葉に使った分は、浮いている字から減らして見せる。
  const unused = [...slots.placed];

  return (
    <GamePlayFrame
      ref={playAreaRef}
      progress={progress}
      result={result}
      title={KOTOBA_ATE_DISPLAY_NAME}
      background={
        <div
          key={`${flooded}`}
          className="rc-ground"
          data-won={flooded || undefined}
        />
      }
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
      <ConceptSwitch />
      <div className="rc-play">
        <main
          className="rc-main"
          style={{ "--rows": markedWords.length } as React.CSSProperties}
          data-won={(solved && !recall.animating) || undefined}
        >
          <div className="rc-notes">
            {markedWords.map(({ word, marks }, row) => {
              const isLatest = row === markedWords.length - 1;
              const shownCount = isLatest ? recall.revealedCount : 4;
              return (
                <div key={word} className="rc-note">
                  {[...word].map((kana, index) => (
                    <span
                      key={`${index}${kana}`}
                      className="rc-trace"
                      data-mark={index < shownCount ? marks[index] : "hidden"}
                    >
                      <Kana kana={kana} />
                    </span>
                  ))}
                </div>
              );
            })}
          </div>

          <div className="rc-floating">
            {recall.floating.map((kana, order) => {
              const at = unused.indexOf(kana);
              if (at >= 0) {
                unused[at] = null;
              }
              return (
                <button
                  type="button"
                  key={`${kana}${order}`}
                  className="rc-float"
                  data-used={at >= 0 || undefined}
                  disabled={disabled}
                  aria-label={`${kana} 答えのどこかに入る`}
                  onClick={() => placeKana(kana)}
                  style={{ "--i": order } as React.CSSProperties}
                >
                  <Kana kana={kana} />
                </button>
              );
            })}
          </div>

          <div
            role="group"
            aria-label="今の言葉"
            className="rc-word"
            key={`shake${shakes}`}
            data-shake={shakes > 0 || undefined}
          >
            {solved && !recall.animating ? (
              <div className="rc-answer">
                <i className="rc-flood" />
                <span className="rc-ruby">{latest.word}</span>
                <span
                  className="rc-spelling"
                  style={
                    { "--n": answerSpelling.length } as React.CSSProperties
                  }
                >
                  {answerSpelling}
                </span>
              </div>
            ) : (
              slots.word.map((slot, index) => {
                if (recall.animating) {
                  const back = index < recall.revealedCount;
                  return (
                    <span
                      key={`r${latestSubmissionId}${index}`}
                      className="rc-slot"
                      data-reply={back ? latest.marks[index] : "waiting"}
                    >
                      <i className="rc-hole" />
                      <Kana className="rc-kana" kana={latest.word[index]!} />
                    </span>
                  );
                }
                const placed = slots.placed[index];
                const pending = cursor === index ? input.pendingRomaji : "";
                return (
                  <button
                    type="button"
                    // biome-ignore lint/suspicious/noArrayIndexKey: 場所そのものを指す。
                    key={index}
                    className="rc-slot"
                    data-cursor={cursor === index || undefined}
                    data-known={
                      (placed === null && recall.known[index] !== null) ||
                      undefined
                    }
                    disabled={disabled}
                    aria-label={`${index + 1}文字目 ${slot ?? "空き"}`}
                    onClick={() => slots.select(index)}
                  >
                    {slot === null || pending ? (
                      <i className="rc-hole" />
                    ) : null}
                    {pending ? (
                      <span className="rc-pending">{pending}</span>
                    ) : slot ? (
                      <Kana key={slot} className="rc-kana" kana={slot} />
                    ) : null}
                    {placed !== null && recall.known[index] !== null ? (
                      <span className="rc-under">{recall.known[index]}</span>
                    ) : null}
                  </button>
                );
              })
            )}
          </div>

          <p className="rc-status" role="status" aria-label="お知らせ">
            {notice ? <b>{notice.text}</b> : solved ? null : `あと${left}回`}
          </p>
        </main>
        <footer className="rc-keys">
          <KotobaAteKeyboard
            kanaMarks={recall.kanaMarks}
            draft={slots.lastKana}
            rowSelection={{
              selectedRowIndex: findKotobaAteRowIndex(selectedRowKana),
              onSelectRow: (rowIndex) =>
                onSelectRow(kotobaAteKeyColumns[rowIndex]![0]!),
            }}
            erasable={slots.hasPlaced || input.pendingRomaji !== ""}
            complete={missing === 0 && !recall.animating && !disabled}
            interactionDisabled={disabled}
            ended={ended}
            onPressKana={input.pressKana}
            onChangeForm={input.changeForm}
            onErase={input.erase}
            onSubmit={input.submit}
            onReplay={handleReplay}
            onStartNewProblem={onStartNewProblem}
          />
        </footer>
      </div>
    </GamePlayFrame>
  );
}

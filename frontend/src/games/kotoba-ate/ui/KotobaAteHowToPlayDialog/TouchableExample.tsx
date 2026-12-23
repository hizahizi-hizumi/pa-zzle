import type { ReactNode } from "react";
import { HowToPlayExample } from "@/components/HowToPlayExample";
import {
  HowToPlayPressHint,
  type HowToPlayPressHintGround,
} from "@/components/HowToPlayPressHint";
import type { KotobaAteDraftInputState } from "@/games/kotoba-ate/play/draft-input";
import { KOTOBA_ATE_WORD_LENGTH } from "@/games/kotoba-ate/puzzle/word";
import { getKotobaAteBoardNotice } from "@/games/kotoba-ate/ui/board/board-notice";
import { REVEAL_SETTLED_MS } from "@/games/kotoba-ate/ui/board/board-timing";
import { KotobaAteClearAnimation } from "@/games/kotoba-ate/ui/board/clear/KotobaAteClearAnimation";
import { KotobaAteBoard } from "@/games/kotoba-ate/ui/board/KotobaAteBoard";
import { useRevealedKanaMarks } from "@/games/kotoba-ate/ui/board/use-revealed-kana-marks";
import {
  canInputExample,
  findExampleHint,
} from "@/games/kotoba-ate/ui/KotobaAteHowToPlayDialog/example-board";
import {
  goalFigure,
  type KotobaAteHowToPlayExample,
} from "@/games/kotoba-ate/ui/KotobaAteHowToPlayDialog/example-definitions";
import {
  exampleFigureStyle,
  exampleFlapHeight,
} from "@/games/kotoba-ate/ui/KotobaAteHowToPlayDialog/figure-size";
import { KeyboardGround } from "@/games/kotoba-ate/ui/KotobaAteHowToPlayDialog/KeyboardGround";
import { useTouchableExample } from "@/games/kotoba-ate/ui/KotobaAteHowToPlayDialog/TouchableExample/use-touchable-example";
import {
  type KotobaAteKey,
  KotobaAteKeyboard,
} from "@/games/kotoba-ate/ui/keyboard/KotobaAteKeyboard";
import { useWideScreen } from "@/games/kotoba-ate/ui/keyboard/use-wide-screen";
import { useKotobaAteSoundEffects } from "@/games/kotoba-ate/ui/use-kotoba-ate-sound-effects";

type TouchableExampleProps = {
  example: KotobaAteHowToPlayExample;
  renderCaption?: (state: KotobaAteDraftInputState) => ReactNode;
};

// 文字を指で隠さず、暗い「決定」の上でも枠が見える置き方にする。
function renderHint(
  { type }: KotobaAteKey,
  ground: HowToPlayPressHintGround,
): ReactNode {
  return type === "kana" ? (
    <HowToPlayPressHint
      frame="edge"
      outline="slightly-rounded"
      pointer="outside-corner"
      ground={ground}
    />
  ) : (
    <HowToPlayPressHint
      frame="outside"
      outline="slightly-rounded"
      pointer="inside-corner"
      ground={ground}
    />
  );
}

function ignoreEndedKey() {}

export function TouchableExample({
  example,
  renderCaption,
}: TouchableExampleProps) {
  const {
    state,
    markedWords,
    shownWords,
    input,
    rowSelection,
    completeClearAnimation,
  } = useTouchableExample(example);
  const wide = useWideScreen();
  const { session, progress, operation, latestSubmissionId } = state;
  const { reveal, kanaMarks } = useRevealedKanaMarks(
    shownWords,
    latestSubmissionId,
  );
  // 例は解き終える問題ではないので、答えを入れてもクリアの音は鳴らさない。
  useKotobaAteSoundEffects(operation, "playing");
  const interactionDisabled = !canInputExample(example, state);
  const hintKey = interactionDisabled ? null : findExampleHint(example, state);
  const { draft } = session.puzzleState;

  return (
    <HowToPlayExample
      figure={
        <div
          className="flex flex-col items-center gap-3"
          style={exampleFigureStyle}
        >
          <KotobaAteClearAnimation
            active={progress === "clearing"}
            startDelayMs={REVEAL_SETTLED_MS}
            onComplete={completeClearAnimation}
          >
            <KotobaAteBoard
              markedWords={markedWords}
              latestWordRevealed={reveal.settled}
              draft={draft}
              pendingRomaji=""
              interactionDisabled={interactionDisabled}
              operation={operation}
              notice={getKotobaAteBoardNotice({
                operation,
                waitingForDictionary: state.waitingSubmittedAt !== null,
                ended: false,
              })}
              clearedAnswerSpelling={
                progress === "playing" ? null : goalFigure.answerSpelling
              }
              figure={{ ...example.rows, flapHeight: exampleFlapHeight }}
            />
          </KotobaAteClearAnimation>
          <KeyboardGround>
            <KotobaAteKeyboard
              kanaMarks={kanaMarks}
              draft={draft}
              rowSelection={rowSelection}
              erasable={draft !== ""}
              complete={draft.length === KOTOBA_ATE_WORD_LENGTH}
              interactionDisabled={interactionDisabled}
              ended={false}
              onPressKana={input.appendKana}
              onChangeForm={input.changeLastKanaForm}
              onErase={input.eraseKana}
              onSubmit={input.submitDraft}
              onReplay={ignoreEndedKey}
              onStartNewProblem={ignoreEndedKey}
              figure={{
                columns: example.columns,
                actions: example.actions,
                pressTiming: "release",
                hint:
                  hintKey === null
                    ? null
                    : {
                        key: hintKey,
                        content: renderHint(hintKey, wide ? "dark" : "light"),
                      },
              }}
            />
          </KeyboardGround>
        </div>
      }
      caption={renderCaption?.(state)}
    />
  );
}

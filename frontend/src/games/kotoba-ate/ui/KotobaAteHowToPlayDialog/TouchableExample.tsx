import type { ReactNode } from "react";
import { HowToPlayExample } from "@/components/HowToPlayExample";
import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import type { KotobaAteDraftInputState } from "@/games/kotoba-ate/play/draft-input";
import {
  canEraseKotobaAteDraft,
  getChangeableKotobaAteKana,
} from "@/games/kotoba-ate/puzzle/draft";
import { readKotobaAteDraftWord } from "@/games/kotoba-ate/puzzle/rules";
import { getKotobaAteBoardNotice } from "@/games/kotoba-ate/ui/board/board-notice";
import { KotobaAteClearAnimation } from "@/games/kotoba-ate/ui/board/clear/KotobaAteClearAnimation";
import { KotobaAteBoard } from "@/games/kotoba-ate/ui/board/KotobaAteBoard";
import { ExampleFigure } from "@/games/kotoba-ate/ui/KotobaAteHowToPlayDialog/ExampleFigure";
import {
  canInputExample,
  findExampleHint,
} from "@/games/kotoba-ate/ui/KotobaAteHowToPlayDialog/example-board";
import {
  goalFigure,
  type KotobaAteHowToPlayExample,
} from "@/games/kotoba-ate/ui/KotobaAteHowToPlayDialog/example-definitions";
import { useTouchableExample } from "@/games/kotoba-ate/ui/KotobaAteHowToPlayDialog/TouchableExample/use-touchable-example";
import {
  type KotobaAteKey,
  KotobaAteKeyboard,
} from "@/games/kotoba-ate/ui/keyboard/KotobaAteKeyboard";
import { useKotobaAteReply } from "@/games/kotoba-ate/ui/use-kotoba-ate-reply";
import { useKotobaAteSoundEffects } from "@/games/kotoba-ate/ui/use-kotoba-ate-sound-effects";

type TouchableExampleProps = {
  example: KotobaAteHowToPlayExample;
  renderCaption?: (state: KotobaAteDraftInputState) => ReactNode;
};

// 文字を指で隠さず、暗い「決定」の上でも枠が見える置き方にする。
function renderHint({ type }: KotobaAteKey): ReactNode {
  return type === "kana" ? (
    <HowToPlayPressHint
      frame="edge"
      outline="slightly-rounded"
      pointer="outside-corner"
      ground="light"
    />
  ) : (
    <HowToPlayPressHint
      frame="outside"
      outline="slightly-rounded"
      pointer="inside-corner"
      ground="light"
    />
  );
}

/** 決定した言葉が、最初の言葉と並んで大きく見える高さにする。 */
const EXAMPLE_ROW_CAPACITY = 3;

function ignoreEndedKey() {}

export function TouchableExample({
  example,
  renderCaption,
}: TouchableExampleProps) {
  const { state, markedWords, input, rowSelection, completeClearAnimation } =
    useTouchableExample(example);
  const { session, progress, operation, latestSubmissionId } = state;
  const { reveal, finishReveal, kanaMarks } = useKotobaAteReply({
    markedWords,
    submissionId: latestSubmissionId,
    operation,
    onShown: input.completeReply,
  });
  // 例は解き終える問題ではないので、答えを入れてもクリアの音は鳴らさない。
  useKotobaAteSoundEffects(operation, "playing");
  const interactionDisabled = !canInputExample(example, state);
  const hintKey = interactionDisabled ? null : findExampleHint(example, state);
  const { problem, puzzleState } = session;
  const { draft } = puzzleState;
  const cleared = progress !== "playing";

  function placeKana(kana: string) {
    finishReveal();
    input.placeKana(kana);
  }

  return (
    <HowToPlayExample
      figure={
        <KotobaAteClearAnimation
          active={progress === "clearing"}
          onComplete={completeClearAnimation}
        >
          <ExampleFigure
            board={
              <KotobaAteBoard
                markedWords={markedWords}
                reveal={reveal}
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
                  cleared ? goalFigure.answerSpelling : null
                }
                onPressSlot={input.chooseSlot}
                onPressUnlocatedKana={placeKana}
                figure={{ rowCapacity: EXAMPLE_ROW_CAPACITY }}
              />
            }
            keyboard={
              <KotobaAteKeyboard
                kanaMarks={kanaMarks}
                changeableKana={getChangeableKotobaAteKana(draft)}
                rowSelection={rowSelection}
                erasable={canEraseKotobaAteDraft(draft)}
                complete={readKotobaAteDraftWord(problem, puzzleState) !== null}
                interactionDisabled={interactionDisabled}
                ended={false}
                cleared={cleared}
                onPressKana={placeKana}
                onChangeForm={input.changeKanaForm}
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
                      : { key: hintKey, content: renderHint(hintKey) },
                }}
              />
            }
          />
        </KotobaAteClearAnimation>
      }
      caption={renderCaption?.(state)}
    />
  );
}

import type { ComponentProps, ReactNode } from "react";
import { HowToPlayExample } from "@/components/HowToPlayExample";
import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import type { KotobaAteDraftInputState } from "@/games/kotoba-ate/play/draft-input";
import {
  canEraseKotobaAteDraft,
  getChangeableKotobaAteKana,
  type KotobaAteKanaSource,
} from "@/games/kotoba-ate/puzzle/draft";
import {
  KOTOBA_ATE_GUESS_LIMIT,
  listKotobaAteOpenedKana,
  readKotobaAteDraftWord,
} from "@/games/kotoba-ate/puzzle/rules";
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
  type KotobaAteExampleStep,
  type KotobaAteHowToPlayExample,
} from "@/games/kotoba-ate/ui/KotobaAteHowToPlayDialog/example-definitions";
import { useTouchableExample } from "@/games/kotoba-ate/ui/KotobaAteHowToPlayDialog/TouchableExample/use-touchable-example";
import { KotobaAteKeyboard } from "@/games/kotoba-ate/ui/keyboard/KotobaAteKeyboard";
import { useKotobaAteReply } from "@/games/kotoba-ate/ui/use-kotoba-ate-reply";
import { useKotobaAteSoundEffects } from "@/games/kotoba-ate/ui/use-kotoba-ate-sound-effects";

type TouchableExampleProps = {
  example: KotobaAteHowToPlayExample;
  renderCaption?: (state: KotobaAteDraftInputState) => ReactNode;
};

const actionKeyHintPlacement = {
  frame: "outside",
  outline: "slightly-rounded",
  pointer: "inside-corner",
} as const;

// 文字を指で隠さず、濃い「決定」の上でも枠が見える置き方にする。
const pressHintPlacements = {
  kana: {
    frame: "edge",
    outline: "slightly-rounded",
    pointer: "outside-corner",
  },
  slot: {
    frame: "edge",
    outline: "slightly-rounded",
    pointer: "outside-corner",
  },
  unlocatedKana: {
    frame: "edge",
    outline: "round",
    pointer: "outside-corner",
  },
  changeForm: actionKeyHintPlacement,
  erase: actionKeyHintPlacement,
  // キーの中の残り回数に、指を重ねない。
  submit: { ...actionKeyHintPlacement, pointer: "outside-corner" },
} as const satisfies Record<
  KotobaAteExampleStep["type"],
  ComponentProps<typeof HowToPlayPressHint>
>;

function renderHint({ type }: KotobaAteExampleStep): ReactNode {
  const hint = (
    <HowToPlayPressHint {...pressHintPlacements[type]} ground="light" />
  );
  return type === "unlocatedKana" ? (
    // 文字を囲む丸に、枠と指を重ねない。
    <span className="pointer-events-none absolute -inset-2">{hint}</span>
  ) : (
    hint
  );
}

/** 決定した並びが大きく見える高さにする。 */
const EXAMPLE_ROW_CAPACITY = 3;

function ignoreEndedKey() {}

export function TouchableExample({
  example,
  renderCaption,
}: TouchableExampleProps) {
  const { state, markedWords, input, rowSelection, completeClearAnimation } =
    useTouchableExample(example);
  const { session, progress, operation, latestSubmissionId } = state;
  const { problem, puzzleState } = session;
  const openedKana = listKotobaAteOpenedKana(problem);
  const { reveal, finishReveal, kanaMarks } = useKotobaAteReply({
    openedKana,
    markedWords,
    submissionId: latestSubmissionId,
    operation,
    onShown: input.completeReply,
  });
  // 例は解き終える問題ではないので、答えを入れてもクリアの音は鳴らさない。
  useKotobaAteSoundEffects(operation, "playing");
  const interactionDisabled = !canInputExample(example, state);
  const hintStep = interactionDisabled ? null : findExampleHint(example, state);
  const { draft } = puzzleState;
  const cleared = progress !== "playing";

  function chooseSlot(index: number) {
    finishReveal();
    input.chooseSlot(index);
  }

  function placeKana(kana: string, source: KotobaAteKanaSource) {
    finishReveal();
    input.placeKana(kana, source);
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
                openedKana={openedKana}
                markedWords={markedWords}
                reveal={reveal}
                draft={draft}
                pendingRomaji=""
                interactionDisabled={interactionDisabled}
                operation={operation}
                notice={getKotobaAteBoardNotice({
                  operation,
                  ended: false,
                  wordLength: openedKana.length,
                })}
                clearedAnswerSpelling={
                  cleared
                    ? (example.answerSpelling ?? goalFigure.answerSpelling)
                    : null
                }
                onPressSlot={chooseSlot}
                onPressUnlocatedKana={(kana) =>
                  placeKana(kana, "unlocatedKana")
                }
                figure={{
                  rowCapacity: EXAMPLE_ROW_CAPACITY,
                  reservedRowCount: example.guessLimit,
                  status: example.actions.includes("submit")
                    ? undefined
                    : "guesses-left",
                  renderKanaOverlay: (rowIndex, kanaIndex) =>
                    hintStep?.type === "slot" &&
                    rowIndex === markedWords.length &&
                    kanaIndex === hintStep.index
                      ? renderHint(hintStep)
                      : null,
                  renderUnlocatedKanaOverlay: (kana) =>
                    hintStep?.type === "unlocatedKana" && kana === hintStep.kana
                      ? renderHint(hintStep)
                      : null,
                }}
              />
            }
            keyboard={
              <KotobaAteKeyboard
                kanaMarks={kanaMarks}
                changeableKana={getChangeableKotobaAteKana(draft)}
                rowSelection={rowSelection}
                erasable={canEraseKotobaAteDraft(draft)}
                guessesLeft={KOTOBA_ATE_GUESS_LIMIT - markedWords.length}
                // 当たりだと返事より先に分からないよう、返事の間は「決定」の見え方を変えない。
                complete={
                  readKotobaAteDraftWord(problem, puzzleState) !== null &&
                  reveal.settled &&
                  !interactionDisabled
                }
                interactionDisabled={interactionDisabled}
                ended={false}
                cleared={cleared}
                onPressKana={(kana) => placeKana(kana, "key")}
                onChangeForm={input.changeKanaForm}
                onErase={input.eraseKana}
                onSubmit={reveal.settled ? input.submitDraft : finishReveal}
                onReplay={ignoreEndedKey}
                onStartNewProblem={ignoreEndedKey}
                figure={{
                  columns: example.columns,
                  actions: example.actions,
                  pressTiming: "release",
                  hint:
                    hintStep === null ||
                    hintStep.type === "slot" ||
                    hintStep.type === "unlocatedKana"
                      ? null
                      : { key: hintStep, content: renderHint(hintStep) },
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

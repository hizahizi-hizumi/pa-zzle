import { HowToPlayCaptionLayers } from "@/components/HowToPlayCaptionLayers";
import { HowToPlayKeyTable } from "@/components/HowToPlayKeyTable";
import {
  type HowToPlayMenuOperation,
  HowToPlayMenuOperations,
} from "@/components/HowToPlayMenuOperations";
import { HowToPlayOverlay } from "@/components/HowToPlayOverlay";
import { HowToPlayRule } from "@/components/HowToPlayRule";
import { HowToPlayScoreRow } from "@/components/HowToPlayScoreRow";
import { HowToPlaySection } from "@/components/HowToPlaySection";
import { HowToPlaySymbolLegend } from "@/components/HowToPlaySymbolLegend";
import { HowToPlayVerdict } from "@/components/HowToPlayVerdict";
import { playMenuOperationItems } from "@/components/play-menu-operations";
import { KOTOBA_ATE_DISPLAY_NAME } from "@/games/kotoba-ate/display-name";
import type { KotobaAteDraftInputState } from "@/games/kotoba-ate/play/draft-input";
import { KOTOBA_ATE_GUESS_LIMIT } from "@/games/kotoba-ate/puzzle/rules";
import {
  calculateKotobaAteSpeedScoreRule,
  KOTOBA_ATE_EXTRA_GUESS_PENALTY,
  KOTOBA_ATE_SCORE_MAXIMUMS,
  KOTOBA_ATE_SPEED_ZERO_SCORE_RATIO,
  KOTOBA_ATE_TARGET_GUESS_COUNT,
} from "@/games/kotoba-ate/score";
import { EXHAUSTED_NOTICE_LABEL } from "@/games/kotoba-ate/ui/board/board-notice";
import { ExhaustedFigure } from "@/games/kotoba-ate/ui/KotobaAteHowToPlayDialog/ExhaustedFigure";
import {
  answerWordRuleExamples,
  anySequenceRuleExample,
  carriedKanaOperationExample,
  changeFormOperationExample,
  chooseSlotOperationExample,
  eraseOperationExample,
  fixOperationExample,
  howToPlayAnswer,
  type KotobaAteHowToPlayExample,
  kanaFormRuleExamples,
  katakanaRuleExample,
  markRuleExample,
  rejectedRuleExamples,
  repeatedKanaRuleExamples,
  replaceOperationExample,
  startRuleExamples,
  submitOperationExample,
  typeOperationExample,
} from "@/games/kotoba-ate/ui/KotobaAteHowToPlayDialog/example-definitions";
import { GoalPlayback } from "@/games/kotoba-ate/ui/KotobaAteHowToPlayDialog/GoalPlayback";
import { MarkSymbol } from "@/games/kotoba-ate/ui/KotobaAteHowToPlayDialog/MarkSymbol";
import { TouchableExample } from "@/games/kotoba-ate/ui/KotobaAteHowToPlayDialog/TouchableExample";
import { KOTOBA_ATE_KEY_LABELS } from "@/games/kotoba-ate/ui/keyboard/key-labels";
import { useWideScreen } from "@/games/kotoba-ate/ui/keyboard/use-wide-screen";
import { kotobaAteGroundDesign } from "@/games/kotoba-ate/ui/kotoba-ate-ground-design";
import { kotobaAtePictogram } from "@/games/kotoba-ate/ui/kotoba-ate-pictogram";
import { kotobaAteMarkNames } from "@/games/kotoba-ate/ui/mark-names";
import {
  ERASE_BUTTON_NAME,
  PLAY_OPERATION_LABELS,
  SCORE_ITEM_LABELS,
} from "@/games/play-vocabulary";
import { formatDurationInWords } from "@/lib/format-elapsed-time";

type KotobaAteHowToPlayDialogProps = {
  open: boolean;
  onClose: () => void;
  onOpenTutorial?: () => void;
};

const game = { name: KOTOBA_ATE_DISPLAY_NAME, pictogram: kotobaAtePictogram };

const { changeForm, submit } = KOTOBA_ATE_KEY_LABELS;

const markLegendItems = (["exact", "elsewhere", "absent"] as const).map(
  (mark) => ({
    id: mark,
    symbol: <MarkSymbol mark={mark} />,
    label: kotobaAteMarkNames[mark],
  }),
);

const answerLead = `答えが「${howToPlayAnswer}」のとき`;

const repeatedKana = "う";

const exampleSpeedWordLength = 4;

const exampleReferenceTime = formatDurationInWords(
  calculateKotobaAteSpeedScoreRule({
    targetGuessCount: KOTOBA_ATE_TARGET_GUESS_COUNT,
    wordLength: exampleSpeedWordLength,
  }).fullScoreMs,
);

/** 決定する前と後で入れ替わる言葉。 */
function renderChange(
  state: KotobaAteDraftInputState,
  before: string,
  after: string,
) {
  const submitted = state.session.puzzleState.guesses.length > 0;
  return (
    <HowToPlayCaptionLayers
      layers={[
        { id: "before", shown: !submitted, content: before },
        { id: "after", shown: submitted, content: after },
      ]}
    />
  );
}

const startCaptions = [
  "レベル1・2の4文字の言葉",
  "レベル5の7文字の言葉",
] as const;

const rejectedReasons = ["4文字目が空いている", "1回目と同じ並び"] as const;

const submittableLabels = {
  allowed: "決定できる",
  disallowed: "決定できない",
};

const answerWordLabels = {
  allowed: "答えになることがある",
  disallowed: "答えにならない",
};

function renderOperation(
  text: string,
  examples: readonly KotobaAteHowToPlayExample[],
  note?: string,
) {
  return (
    <li>
      <HowToPlayRule
        headingLevel={4}
        text={text}
        note={note}
        arrangement="stacked"
        examples={examples.map((example, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: 例の並びは変わらない。
          <TouchableExample key={index} example={example} />
        ))}
      />
    </li>
  );
}

const menuOperations: readonly HowToPlayMenuOperation[] = [
  {
    item: playMenuOperationItems.replay,
    text: "決定した並びを/すべて消して/同じ問題を/最初から/やり直します。/時間も/0に/戻ります。",
  },
  {
    item: playMenuOperationItems.startNewProblem,
    text: "同じレベルの/別の問題に/変えます。",
  },
];

export function KotobaAteHowToPlayDialog({
  open,
  onClose,
  onOpenTutorial,
}: KotobaAteHowToPlayDialogProps) {
  const wide = useWideScreen();
  return (
    <HowToPlayOverlay
      open={open}
      game={game}
      groundDesign={kotobaAteGroundDesign}
      description={`隠れている/言葉を/${KOTOBA_ATE_GUESS_LIMIT}回以内に/当てる/パズルです。`}
      goal={<GoalPlayback />}
      onClose={onClose}
      onOpenTutorial={onOpenTutorial}
      rules={
        <>
          <HowToPlayRule
            text="文字を/入れて/「決定」を/押すと/答えに/入っている文字と/場所も/合っている文字が/濃さと丸で/分かります。"
            arrangement="stacked"
            examples={
              <TouchableExample
                example={markRuleExample}
                renderCaption={() => (
                  <HowToPlaySymbolLegend
                    lead={answerLead}
                    items={markLegendItems}
                  />
                )}
              />
            }
          />
          <HowToPlayRule
            text="始めは/1文字だけ/開いています。/言葉は/レベル3から/1文字ずつ/長くなります。"
            arrangement="stacked"
            examples={startRuleExamples.map((example, index) => (
              <TouchableExample
                key={example.problem.answer}
                example={example}
                renderCaption={() => startCaptions[index]}
              />
            ))}
          />
          <HowToPlayRule
            text="意味の無い並びも/決定できます。/まだ出ていない文字を/まとめて/調べられます。"
            arrangement="stacked"
            examples={
              <TouchableExample
                example={anySequenceRuleExample}
                renderCaption={(state) =>
                  renderChange(
                    state,
                    "意味の無い並び",
                    "「う」と「し」が入っていると分かった",
                  )
                }
              />
            }
          />
          <HowToPlayRule
            text="同じ文字を/2つ入れると/答えに/入っている数より/多い分は/薄く/なります。"
            arrangement="stacked"
            examples={repeatedKanaRuleExamples.map((example) => (
              <TouchableExample
                key={example.problem.answer}
                example={example}
                renderCaption={() =>
                  `答えの「${example.problem.answer}」に「${repeatedKana}」は${example.problem.answer.split(repeatedKana).length - 1}つ`
                }
              />
            ))}
          />
          <HowToPlayRule
            text="「こ」と「ご」や/「つ」と「っ」は/別の文字として/調べます。/「こ」を/入れても/「ご」が/入っているかは/分かりません。"
            arrangement="stacked"
            examples={kanaFormRuleExamples.map((example, index) => (
              <TouchableExample
                key={example.draft}
                example={example}
                renderCaption={(state) =>
                  renderChange(
                    state,
                    `答えは「${howToPlayAnswer}」`,
                    index === 0 ? "「こ」は入っていない" : "「ご」は入っている",
                  )
                }
              />
            ))}
          />
          <HowToPlayRule
            text={`文字が/足りないときと/前に決定した並びと/同じときは/決定できません。/${KOTOBA_ATE_GUESS_LIMIT}回にも/数えません。`}
            arrangement="stacked"
            examples={rejectedRuleExamples.map((example, index) => (
              <TouchableExample
                key={example.draft}
                example={example}
                renderCaption={() => (
                  <HowToPlayVerdict
                    verdict="disallowed"
                    labels={submittableLabels}
                    ruleReason={rejectedReasons[index]}
                  />
                )}
              />
            ))}
          />
          <HowToPlayRule
            text="小学生でも/知っているような/形の変わらない言葉が/答えに/なります。/「はなれる」や/「たのしい」のように/形の変わる言葉は/答えに/なりません。"
            arrangement="stacked"
            examples={answerWordRuleExamples.map((example, index) => (
              <TouchableExample
                key={example.draft}
                example={example}
                renderCaption={() => (
                  <HowToPlayVerdict
                    verdict={index === 0 ? "allowed" : "disallowed"}
                    labels={answerWordLabels}
                    ruleReason={
                      index === 0
                        ? "形の変わらない言葉"
                        : "「はなれた」と形が変わる"
                    }
                  />
                )}
              />
            ))}
          />
          <HowToPlayRule
            text="カタカナで/書く言葉も/答えに/なります。/ひらがなで/入れます。"
            arrangement="stacked"
            examples={
              <TouchableExample
                example={katakanaRuleExample}
                renderCaption={() => "「セーター」を「せーたー」と入れた"}
              />
            }
          />
        </>
      }
      operations={
        <>
          <HowToPlaySection title="文字の入れ方">
            {renderOperation(
              `${
                wide
                  ? "文字のキーを/押すと/空いた場所に/左から順に/入ります。"
                  : "上の段で/「か」などの/行を/押してから/下の段の/文字を/押すと/空いた場所に/左から順に/入ります。"
              }/空いた場所が/無くなると/それより多くは/入りません。`,
              [typeOperationExample],
            )}
            {renderOperation(
              `入れたい場所や/直したい文字を/押してから/文字のキーを/押すと/そこに/入ります。/入れた文字を/押してから/${ERASE_BUTTON_NAME}や/「${changeForm}」を/押すと/その文字が/消えたり/変わったり/します。`,
              [chooseSlotOperationExample],
            )}
            {renderOperation(
              `「${changeForm}」を/押すと/最後に入れた文字が/「ば」「ぱ」や/小さい「っ」などに/変わります。/押すたびに/「は」「ば」「ぱ」と/順に/変わります。`,
              [changeFormOperationExample],
            )}
            {renderOperation(
              `${ERASE_BUTTON_NAME}を/押すと/最後に入れた文字が/消えます。/押し続けると/1文字ずつ/次々に/消えます。`,
              [eraseOperationExample],
            )}
            {renderOperation(
              `空いた場所を/すべて埋めて/「${submit}」を/押すと/調べた結果が/入れた文字と/文字のキーに/出ます。/決定した並びは/取り消せません。`,
              [submitOperationExample],
              wide
                ? "「だ」や「ご」の/結果は/「た」や「こ」の/下に/小さく/出ます。"
                : "「だ」や「ご」の/結果は/「た」や「こ」の/キーの中の/小さい文字に/出ます。/ほかの行の/結果は/上の段で/その行を/押すと/見えます。",
            )}
            {renderOperation(
              "場所も/合っている文字は/次に入れるときも/残ります。/すぐ下に出る/丸で囲まれた文字を/押すと/空いた場所に/入ります。",
              [carriedKanaOperationExample],
              "残っている文字は/同じ文字を/押しても/飛ばしても/同じです。",
            )}
            {renderOperation(
              "前に決定した並びと/同じで/決定できなかった後は/次の文字を/入れると/入れてあった文字が/消えます。/1文字だけ/直すときは/先に/その文字を/押します。",
              [replaceOperationExample, fixOperationExample],
            )}
          </HowToPlaySection>
          <HowToPlaySection title="キーボード" availability="fine-pointer">
            <li>
              <HowToPlayKeyTable
                keys={[
                  {
                    keys: ["A", "〜", "Z"],
                    description: "文字を/ローマ字で/入れます。",
                  },
                  { keys: ["-"], description: "「ー」を/入れます。" },
                  {
                    keys: ["Backspace"],
                    description: "最後に入れた文字を/消します。",
                  },
                  {
                    keys: ["Enter"],
                    description: `「${submit}」を/押します。`,
                  },
                ]}
              />
            </li>
          </HowToPlaySection>
          <HowToPlaySection title="やり直し">
            <HowToPlayMenuOperations operations={menuOperations} />
          </HowToPlaySection>
          <HowToPlaySection title={EXHAUSTED_NOTICE_LABEL}>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text={`${KOTOBA_ATE_GUESS_LIMIT}回で/当てられないと/「${EXHAUSTED_NOTICE_LABEL}」と/出て/時間が/止まり/そこで/終わります。/答えは/出ないので/「${PLAY_OPERATION_LABELS.replay}」で/同じ問題に/また/挑戦できます。`}
                arrangement="stacked"
                resettable={false}
                examples={<ExhaustedFigure />}
              />
            </li>
          </HowToPlaySection>
        </>
      }
      scoring={
        <>
          <HowToPlaySection
            title={SCORE_ITEM_LABELS.efficiency}
            value={`${KOTOBA_ATE_SCORE_MAXIMUMS.efficiency}点`}
            lead="目安の回数以内に/当てれば/満点です。"
          >
            <HowToPlayScoreRow
              measure="目安を超えた回数"
              deduction={`1回 −${KOTOBA_ATE_EXTRA_GUESS_PENALTY}点`}
              text="意味の無い並びを/決定したときも/1回に/数えます。"
            />
            <HowToPlayScoreRow
              measure={EXHAUSTED_NOTICE_LABEL}
              text="答えを/当てられなかったときは/点が/付きません。"
            />
            <HowToPlayScoreRow
              measure="目安の回数"
              text={`どの問題も/${KOTOBA_ATE_TARGET_GUESS_COUNT}回です。`}
            />
          </HowToPlaySection>
          <HowToPlaySection
            title={SCORE_ITEM_LABELS.speed}
            value={`${KOTOBA_ATE_SCORE_MAXIMUMS.speed}点`}
            lead={`基準時間以内なら/満点です。/超えると/下がります。/基準時間の/${KOTOBA_ATE_SPEED_ZERO_SCORE_RATIO}倍で/0点です。`}
          >
            <HowToPlayScoreRow
              measure="基準時間"
              text={`言葉が/長い問題ほど/長く/なります。/${exampleSpeedWordLength}文字なら/${exampleReferenceTime}です。`}
            />
          </HowToPlaySection>
        </>
      }
    />
  );
}

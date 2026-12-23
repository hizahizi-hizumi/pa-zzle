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
import { HowToPlayVerdict } from "@/components/HowToPlayVerdict";
import { playMenuOperationItems } from "@/components/play-menu-operations";
import pictogramSvg from "@/games/kotoba-ate/assets/pictogram.svg?raw";
import { KOTOBA_ATE_DISPLAY_NAME } from "@/games/kotoba-ate/display-name";
import type { KotobaAteDraftInputState } from "@/games/kotoba-ate/play/draft-input";
import { KOTOBA_ATE_GUESS_LIMIT } from "@/games/kotoba-ate/puzzle/rules";
import { KOTOBA_ATE_WORD_LENGTH } from "@/games/kotoba-ate/puzzle/word";
import {
  KOTOBA_ATE_EXTRA_GUESS_PENALTY,
  KOTOBA_ATE_SCORE_MAXIMUMS,
  KOTOBA_ATE_SPEED_ZERO_SCORE_RATIO,
} from "@/games/kotoba-ate/score";
import { EXHAUSTED_NOTICE_LABEL } from "@/games/kotoba-ate/ui/board/board-notice";
import { ExhaustedFigure } from "@/games/kotoba-ate/ui/KotobaAteHowToPlayDialog/ExhaustedFigure";
import {
  acceptedWordRuleExamples,
  changeFormOperationExample,
  eraseOperationExample,
  howToPlayAnswer,
  type KotobaAteHowToPlayExample,
  kanaFormRuleExamples,
  katakanaRuleExample,
  knownWrongWordRuleExample,
  markRuleExample,
  openerRuleExample,
  repeatedKanaRuleExamples,
  replaceOperationExample,
  submitOperationExample,
  typeOperationExample,
} from "@/games/kotoba-ate/ui/KotobaAteHowToPlayDialog/example-definitions";
import { GoalPlayback } from "@/games/kotoba-ate/ui/KotobaAteHowToPlayDialog/GoalPlayback";
import { MarkLegend } from "@/games/kotoba-ate/ui/KotobaAteHowToPlayDialog/MarkLegend";
import { TouchableExample } from "@/games/kotoba-ate/ui/KotobaAteHowToPlayDialog/TouchableExample";
import { KOTOBA_ATE_KEY_LABELS } from "@/games/kotoba-ate/ui/keyboard/key-labels";
import { SCORE_ITEM_LABELS } from "@/games/play-vocabulary";

type KotobaAteHowToPlayDialogProps = {
  open: boolean;
  onClose: () => void;
  onOpenTutorial?: () => void;
};

const game = { name: KOTOBA_ATE_DISPLAY_NAME, pictogramSvg };

const { changeForm, erase, submit } = KOTOBA_ATE_KEY_LABELS;

const acceptedWordReasons = {
  allowed: "1回に数える",
  disallowed: "回数に数えない",
} as const;

function renderMarkCaption() {
  return (
    <span className="flex flex-col items-center gap-2">
      <span>{`答えが「${howToPlayAnswer}」のとき`}</span>
      <MarkLegend />
    </span>
  );
}

function renderGuessCountCaption({ session }: KotobaAteDraftInputState) {
  const guessCount = session.puzzleState.guesses.length;
  return (
    <HowToPlayCaptionLayers
      layers={[0, 1].map((count) => ({
        id: String(count),
        shown: guessCount === count,
        content: `入れた回数 ${count}回`,
      }))}
    />
  );
}

function renderAcceptedWordCaption(
  { draftAccepted }: KotobaAteHowToPlayExample,
  { session }: KotobaAteDraftInputState,
) {
  const verdict = draftAccepted ? "allowed" : "disallowed";
  return (
    <HowToPlayVerdict
      verdict={verdict}
      labels={{
        allowed:
          session.puzzleState.guesses.length > 0 ? "入れられた" : "入れられる",
        disallowed: "入れられない",
      }}
      ruleReason={acceptedWordReasons[verdict]}
    />
  );
}

function renderKnownWrongWordCaption({ session }: KotobaAteDraftInputState) {
  const submitted = session.puzzleState.guesses.length > 0;
  return (
    <HowToPlayCaptionLayers
      layers={[
        {
          id: "before",
          shown: !submitted,
          content: "「う」で終わらないので答えではない",
        },
        {
          id: "after",
          shown: submitted,
          content: "「し」と「ん」が入っていると分かった",
        },
      ]}
    />
  );
}

function renderOperation(
  text: string,
  example: KotobaAteHowToPlayExample,
  note?: string,
) {
  return (
    <li>
      <HowToPlayRule
        headingLevel={4}
        text={text}
        note={note}
        arrangement="stacked"
        examples={<TouchableExample example={example} />}
      />
    </li>
  );
}

const menuOperations: readonly HowToPlayMenuOperation[] = [
  {
    item: playMenuOperationItems.replay,
    text: "時間も/入れた言葉も/消して/同じ問題を/最初から/やり直します。",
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
  return (
    <HowToPlayOverlay
      open={open}
      game={game}
      description={`隠れている/${KOTOBA_ATE_WORD_LENGTH}文字の/言葉を/${KOTOBA_ATE_GUESS_LIMIT}回以内に/当てる/パズルです。`}
      goal={<GoalPlayback />}
      onClose={onClose}
      onOpenTutorial={onOpenTutorial}
      rules={
        <>
          <HowToPlayRule
            text="言葉を/決定すると/答えに/入っている文字と/その場所が/色で/分かります。"
            arrangement="stacked"
            examples={
              <TouchableExample
                example={markRuleExample}
                renderCaption={renderMarkCaption}
              />
            }
          />
          <HowToPlayRule
            text={`いちばん上の/最初の言葉は/問題ごとに/決まっていて/色も/付いています。/${KOTOBA_ATE_GUESS_LIMIT}回には/数えません。`}
            arrangement="stacked"
            examples={
              <TouchableExample
                example={openerRuleExample}
                renderCaption={renderGuessCountCaption}
              />
            }
          />
          <HowToPlayRule
            text="同じ文字を/2つ入れると/答えにある数だけ/色が/付きます。"
            arrangement="stacked"
            examples={repeatedKanaRuleExamples.map((example, index) => (
              <TouchableExample
                key={example.problem.answer}
                example={example}
                renderCaption={() =>
                  `答えが「${example.problem.answer}」なら${index + 1}つ`
                }
              />
            ))}
          />
          <HowToPlayRule
            text="「こ」と「ご」や/「つ」と「っ」は/別の文字です。"
            arrangement="stacked"
            examples={kanaFormRuleExamples.map((example, index) => (
              <TouchableExample
                key={example.draft}
                example={example}
                renderCaption={() =>
                  index === 0
                    ? `「${howToPlayAnswer}」に「こ」は入っていない`
                    : `「${howToPlayAnswer}」に「ご」は入っている`
                }
              />
            ))}
          />
          <HowToPlayRule
            text="辞書にある/言葉を/入れられます。/動きや様子を/表す言葉は/言い切る形で/入れます。"
            arrangement="stacked"
            examples={acceptedWordRuleExamples.map((example) => (
              <TouchableExample
                key={example.draft}
                example={example}
                renderCaption={(state) =>
                  renderAcceptedWordCaption(example, state)
                }
              />
            ))}
          />
          <HowToPlayRule
            text="カタカナの言葉も/ひらがなで/入れます。/答えに/なることも/あります。"
            arrangement="stacked"
            examples={
              <TouchableExample
                example={katakanaRuleExample}
                renderCaption={() => "タクシー"}
              />
            }
          />
          <HowToPlayRule
            text="答えではないと/分かっている言葉も/入れられます。/まだ入れていない文字を/まとめて/調べられます。"
            arrangement="stacked"
            examples={
              <TouchableExample
                example={knownWrongWordRuleExample}
                renderCaption={renderKnownWrongWordCaption}
              />
            }
          />
        </>
      }
      operations={
        <>
          <HowToPlaySection title="言葉の入れ方">
            {renderOperation(
              "文字を/押すと/左から順に/入ります。",
              typeOperationExample,
            )}
            {renderOperation(
              `「${changeForm}」を/押すと/最後の文字に/点や丸が/付いたり/文字が/小さく/なったりします。/押すたびに/次の形へ/変わります。`,
              changeFormOperationExample,
            )}
            {renderOperation(
              `「${erase}」を/押すと/最後の文字が/消えます。/押し続けると/続けて/消えます。`,
              eraseOperationExample,
            )}
            {renderOperation(
              `${KOTOBA_ATE_WORD_LENGTH}文字/入れて/「${submit}」を/押すと/言葉と/文字のキーに/色が/付きます。/決定した言葉は/取り消せません。`,
              submitOperationExample,
              "「だ」や「ご」の/色は/「た」や「こ」の/キーの/下の段に/付きます。",
            )}
            {renderOperation(
              "「辞書に無い言葉」・/「もう入れた言葉」と/出たときは/消さずに/次の文字を/押すと/新しい言葉を/入れられます。",
              replaceOperationExample,
            )}
          </HowToPlaySection>
          <HowToPlaySection title="キーボード" availability="fine-pointer">
            <li>
              <HowToPlayKeyTable
                keys={[
                  { keys: ["A", "〜", "Z"], description: "ローマ字で/入れる" },
                  { keys: ["Backspace"], description: "最後の文字を/消す" },
                  { keys: ["Enter"], description: "決定する" },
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
                text={`${KOTOBA_ATE_GUESS_LIMIT}回で/当たらないと/そこで/終わります。/時間も/止まります。/答えは/出ません。`}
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
              text="答えではないと/分かっている言葉を/入れた回も/数えます。"
            />
            <HowToPlayScoreRow
              measure={EXHAUSTED_NOTICE_LABEL}
              text="答えを/当てられなかったときは/点が/付きません。"
            />
            <HowToPlayScoreRow
              measure="目安の回数"
              text="似た言葉が/多い問題ほど/多く/なります。"
            />
          </HowToPlaySection>
          <HowToPlaySection
            title={SCORE_ITEM_LABELS.speed}
            value={`${KOTOBA_ATE_SCORE_MAXIMUMS.speed}点`}
            lead={`基準時間以内なら/満点です。/超えると/下がります。/基準時間の/${KOTOBA_ATE_SPEED_ZERO_SCORE_RATIO}倍で/0点です。`}
          >
            <HowToPlayScoreRow
              measure="基準時間"
              text="目安の回数が/多い問題ほど/長く/なります。"
            />
          </HowToPlaySection>
        </>
      }
    />
  );
}

import { HowToPlayKeyTable } from "@/components/HowToPlayKeyTable";
import {
  type HowToPlayMenuOperation,
  HowToPlayMenuOperations,
} from "@/components/HowToPlayMenuOperations";
import { HowToPlayOverlay } from "@/components/HowToPlayOverlay";
import { HowToPlayPhrases } from "@/components/HowToPlayPhrases";
import { HowToPlayRule } from "@/components/HowToPlayRule";
import { HowToPlayScoreRow } from "@/components/HowToPlayScoreRow";
import { HowToPlaySection } from "@/components/HowToPlaySection";
import { playMenuOperationItems } from "@/components/play-menu-operations";
import pictogramSvg from "@/games/kotoba-ate/assets/pictogram.svg?raw";
import { KOTOBA_ATE_DISPLAY_NAME } from "@/games/kotoba-ate/display-name";
import {
  KOTOBA_ATE_GUESS_LIMIT,
  listKotobaAteMarkedWords,
} from "@/games/kotoba-ate/puzzle/rules";
import { KOTOBA_ATE_WORD_LENGTH } from "@/games/kotoba-ate/puzzle/word";
import {
  KOTOBA_ATE_EXTRA_GUESS_PENALTY,
  KOTOBA_ATE_SCORE_MAXIMUMS,
  KOTOBA_ATE_SPEED_ZERO_SCORE_RATIO,
} from "@/games/kotoba-ate/score";
import { EXHAUSTED_NOTICE_LABEL } from "@/games/kotoba-ate/ui/board/board-notice";
import { kotobaAteHowToPlayExample } from "@/games/kotoba-ate/ui/KotobaAteHowToPlayDialog/example-words";
import { WordFigure } from "@/games/kotoba-ate/ui/KotobaAteHowToPlayDialog/WordFigure";
import { KOTOBA_ATE_KEY_LABELS } from "@/games/kotoba-ate/ui/keyboard/key-labels";
import {
  PLAY_OPERATION_LABELS,
  SCORE_ITEM_LABELS,
} from "@/games/play-vocabulary";

type KotobaAteHowToPlayDialogProps = {
  open: boolean;
  onClose: () => void;
  onOpenTutorial?: () => void;
};

const game = { name: KOTOBA_ATE_DISPLAY_NAME, pictogramSvg };

const goalWords = listKotobaAteMarkedWords(kotobaAteHowToPlayExample.problem, {
  guesses: kotobaAteHowToPlayExample.guesses,
  draft: "",
});
const [openerExample, guessExample] = goalWords;

const { changeForm, erase, submit } = KOTOBA_ATE_KEY_LABELS;
const { replay, startNewProblem } = PLAY_OPERATION_LABELS;

const inputOperations = [
  "下の文字を/押すと/左から順に/入ります。",
  `「${changeForm}」を/押すと/最後の文字が/「は」「ば」「ぱ」や/「つ」「っ」「づ」のように/変わります。`,
  `「${erase}」を/押すと/最後の文字が/消えます。`,
  `${KOTOBA_ATE_WORD_LENGTH}文字/そろえて/「${submit}」を/押すと/色が/付きます。/決定した言葉は/取り消せません。`,
  "下の文字にも/同じ色が/付くので/調べた文字が/分かります。",
] as const;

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
      goal={<WordFigure words={goalWords} size="goal" />}
      onClose={onClose}
      onOpenTutorial={onOpenTutorial}
      rules={
        <>
          <HowToPlayRule
            text="場所も/合っている文字は/青に、/入っているけれど/場所が違う文字は/橙の丸に、/入っていない文字は/暗く/なります。"
            arrangement="stacked"
            resettable={false}
            examples={<WordFigure words={[guessExample!]} />}
          />
          <HowToPlayRule
            text="同じ文字を/2つ入れると、/答えにある数だけ/色が/付きます。"
            arrangement="stacked"
            resettable={false}
            examples={
              <WordFigure
                words={[openerExample!]}
                caption="答えの「ん」は1つだけ"
              />
            }
          />
          <HowToPlayRule
            text="「く」と「ぐ」、/「つ」と「っ」のように、/点や大きさが/違えば/別の文字です。"
            arrangement="stacked"
            resettable={false}
            examples={
              <WordFigure
                words={[guessExample!]}
                caption="答えにあるのは「ぐ」ではなく「く」"
              />
            }
          />
        </>
      }
      operations={
        <>
          <HowToPlaySection title="言葉の入れ方">
            {inputOperations.map((text) => (
              <li key={text} className="text-body">
                <HowToPlayPhrases text={text} />
              </li>
            ))}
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
          <HowToPlaySection
            title="入れられる言葉"
            lead="辞書にある言葉を/入れられます。/動きや様子を/表す言葉は/「かんがえる」のように/言い切る形で/入れます。/辞書に無い言葉は/回数に/数えません。"
          />
          <HowToPlaySection
            title={EXHAUSTED_NOTICE_LABEL}
            lead={`${KOTOBA_ATE_GUESS_LIMIT}回で/当たらなければ/そこで/終わりです。/「${replay}」か/「${startNewProblem}」を/選べます。`}
          />
          <HowToPlaySection title="やり直し">
            <HowToPlayMenuOperations operations={menuOperations} />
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
              text="答えではない/言葉で/調べた回も/同じに/数えます。"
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

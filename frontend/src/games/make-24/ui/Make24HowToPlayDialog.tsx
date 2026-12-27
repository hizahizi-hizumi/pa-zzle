import {
  type HowToPlayKey,
  HowToPlayKeyTable,
} from "@/components/HowToPlayKeyTable";
import {
  type HowToPlayMenuOperation,
  HowToPlayMenuOperations,
} from "@/components/HowToPlayMenuOperations";
import { HowToPlayOverlay } from "@/components/HowToPlayOverlay";
import { HowToPlayScoreRow } from "@/components/HowToPlayScoreRow";
import { HowToPlaySection } from "@/components/HowToPlaySection";
import { playMenuOperationItems } from "@/components/play-menu-operations";
import { MAKE_24_DISPLAY_NAME } from "@/games/make-24/display-name";
import { make24Operators } from "@/games/make-24/puzzle/operator";
import {
  MAKE_24_SCORE_MAXIMUMS,
  MAKE_24_SPEED_ZERO_SCORE_RATIO,
} from "@/games/make-24/score";
import { make24OperatorKeys } from "@/games/make-24/ui/board/formula-keys";
import {
  awaitingCloseExample,
  closeExample,
  deleteExample,
  flawedExample,
  fractionExample,
  insertExample,
  negativeExample,
  orderExample,
  parenthesesExample,
  precedenceExample,
  replaceExample,
  targetExample,
  writeExample,
  zeroExample,
} from "@/games/make-24/ui/Make24HowToPlayDialog/example-definitions";
import { GoalPlayback } from "@/games/make-24/ui/Make24HowToPlayDialog/GoalPlayback";
import { RuleWithExamples } from "@/games/make-24/ui/Make24HowToPlayDialog/RuleWithExamples";
import { make24GroundDesign } from "@/games/make-24/ui/make-24-ground-design";
import { make24Pictogram } from "@/games/make-24/ui/make-24-pictogram";
import { MAKE_24_MISSED_TARGET_LABEL } from "@/games/make-24/ui/score-vocabulary";
import {
  PLAY_OPERATION_LABELS,
  SCORE_ITEM_LABELS,
} from "@/games/play-vocabulary";

type Make24HowToPlayDialogProps = {
  open: boolean;
  onClose: () => void;
  onOpenTutorial?: () => void;
};

const game = { name: MAKE_24_DISPLAY_NAME, pictogram: make24Pictogram };

const menuOperations: readonly HowToPlayMenuOperation[] = [
  {
    item: playMenuOperationItems.restart,
    text: `式を/全部/消します。/時間と/「${MAKE_24_MISSED_TARGET_LABEL}」の回数は/そのままで/「${PLAY_OPERATION_LABELS.restart}」の回数が/1つ/増えます。`,
  },
  {
    item: playMenuOperationItems.replay,
    text: `時間と/「${MAKE_24_MISSED_TARGET_LABEL}」と/「${PLAY_OPERATION_LABELS.restart}」の回数を/0に/戻して/同じ問題を/最初から/やり直します。`,
  },
  {
    item: playMenuOperationItems.startNewProblem,
    text: "同じレベルの別の問題に/変えます。",
  },
];

const keyboardKeys: readonly HowToPlayKey[] = [
  { keys: ["0〜9"], description: "数を/入れます。" },
  {
    keys: [
      ...make24Operators.map((operator) => make24OperatorKeys[operator]),
      "(",
      ")",
    ],
    description: "記号と/かっこを/入れます。",
  },
  { keys: ["←", "→"], description: "縦の線を/左右に/動かします。" },
  {
    keys: ["Backspace"],
    description: "縦の線のすぐ左の数・記号・かっこを/1つ/消します。",
  },
];

export function Make24HowToPlayDialog({
  open,
  onClose,
  onOpenTutorial,
}: Make24HowToPlayDialogProps) {
  return (
    <HowToPlayOverlay
      open={open}
      game={game}
      groundDesign={make24GroundDesign}
      description="4つの数を/全部/使って/24になる/式を/作る/パズルです。"
      goal={<GoalPlayback />}
      onClose={onClose}
      onOpenTutorial={onOpenTutorial}
      rules={
        <>
          <RuleWithExamples
            text="4つの数を/全部/1回ずつ/使って/24を/作ります。"
            note="24に/なれば/どの作り方でも/正解です。"
            examples={[targetExample]}
          />
          <RuleWithExamples
            text="掛け算・割り算を/足し算・引き算より/先に/計算します。"
            examples={[precedenceExample]}
          />
          <RuleWithExamples
            text="かっこで/囲んだ所を/先に/計算します。"
            note="かっこの中に/かっこを/入れることも/できます。"
            examples={[parenthesesExample]}
          />
          <RuleWithExamples
            text="途中の計算の答えは/マイナスや/分数でも/かまいません。"
            examples={[negativeExample, fractionExample]}
          />
          <RuleWithExamples
            text="0で/割ると/答えが/出ません。"
            note="0を/足す・引く・掛ける計算は/できます。/0を/ほかの数で/割る計算も/できます。"
            examples={[zeroExample]}
          />
        </>
      }
      operations={
        <>
          <HowToPlaySection
            title="式の書き方"
            lead="4つの数を/使い切ると/24に/なったかが/わかります。"
          >
            <li>
              <RuleWithExamples
                headingLevel={4}
                text="数・記号・かっこは/ボタンを/押すと/式の縦の線の所に/入ります。"
                examples={[writeExample]}
              />
            </li>
            <li>
              <RuleWithExamples
                headingLevel={4}
                text="数か「)」の右には/記号を/入れます。/ほかの所には/数か「(」を/入れます。"
                note="「)」は/閉じていない「(」が/左にあるときに/数か「)」の右に/入れます。/記号は/3つまで/入ります。"
                examples={[orderExample]}
              />
            </li>
            <li>
              <RuleWithExamples
                headingLevel={4}
                text="4つ目の数を/入れると/式の終わりの「)」は/押さなくても/薄い字で/入ります。"
                examples={[closeExample]}
              />
            </li>
            <li>
              <RuleWithExamples
                headingLevel={4}
                text="式を/押すと/押した所へ/縦の線が/動きます。"
                note="式を/なぞっても/縦の線が/動きます。"
                examples={[insertExample]}
              />
            </li>
            <li>
              <RuleWithExamples
                headingLevel={4}
                text="縦の線が/記号の隣に/あるときに/別の記号を/押すと/その記号が/替わります。"
                examples={[replaceExample]}
              />
            </li>
            <li>
              <RuleWithExamples
                headingLevel={4}
                text="「)」のボタンの右にある/「1つ消す」を/押すと/縦の線の/すぐ左が/消えます。"
                note="数・記号・かっこを/1つずつ/消せます。/消した数は/また/使えます。"
                examples={[deleteExample]}
              />
            </li>
          </HowToPlaySection>
          <HowToPlaySection
            title="24に/ならなかったとき"
            lead="4つの数を/使い切った/式の答えが/24で/なければ/「= 24」が/「≠ 24」に/変わり/式の下に/答えが/出ます。/そのまま/式を/直せます。"
          >
            <li>
              <RuleWithExamples
                headingLevel={4}
                text="記号やかっこが/足りない所・余った所と/0で/割った所に/下線が/付きます。"
                note="4つの数を/使い切ったときに/付いて/直すと/消えます。"
                examples={[flawedExample]}
              />
            </li>
            <li>
              <RuleWithExamples
                headingLevel={4}
                text="閉じていない「(」にも/下線が/付きます。/「)」を/入れると/24に/なったかが/わかります。"
                note="4つの数を/使い切ってから/「(」を/入れたり/「)」を/消したりしたときに/付きます。"
                examples={[awaitingCloseExample]}
              />
            </li>
          </HowToPlaySection>
          <HowToPlaySection title="やり直し">
            <HowToPlayMenuOperations operations={menuOperations} />
          </HowToPlaySection>
          <HowToPlaySection title="キーボード" availability="fine-pointer">
            <li>
              <HowToPlayKeyTable keys={keyboardKeys} />
            </li>
          </HowToPlaySection>
        </>
      }
      scoring={
        <HowToPlaySection
          title={SCORE_ITEM_LABELS.speed}
          value={`${MAKE_24_SCORE_MAXIMUMS.speed}点`}
          lead={`問題ごとの基準時間/以内なら/満点です。/超えると/下がります。/基準時間の${MAKE_24_SPEED_ZERO_SCORE_RATIO}倍で/0点です。`}
        >
          <HowToPlayScoreRow
            measure="基準時間"
            text="24の作り方を/思いつきにくい/問題や/どの2つの数から/計算するか/迷う問題や/長い式を/書く問題ほど/長く/なります。"
          />
          <HowToPlayScoreRow
            measure={MAKE_24_MISSED_TARGET_LABEL}
            text="何回/出ても/点は/下がりません。/結果に/出る回数は/同じ答えを/まとめて/1回と/数えます。"
          />
          <HowToPlayScoreRow
            measure={`「${PLAY_OPERATION_LABELS.restart}」`}
            text="何回/使っても/点は/下がりません。/使った回数は/結果の「採点内訳」に/出ます。"
          />
        </HowToPlaySection>
      }
    />
  );
}

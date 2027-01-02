import {
  type HowToPlayKey,
  HowToPlayKeyTable,
} from "@/components/HowToPlayKeyTable";
import {
  type HowToPlayMenuOperation,
  HowToPlayMenuOperations,
} from "@/components/HowToPlayMenuOperations";
import { HowToPlayOverlay } from "@/components/HowToPlayOverlay";
import { HowToPlayRule } from "@/components/HowToPlayRule";
import { HowToPlayScoreRow } from "@/components/HowToPlayScoreRow";
import { HowToPlaySection } from "@/components/HowToPlaySection";
import { playMenuOperationItems } from "@/components/play-menu-operations";
import {
  PLAY_OPERATION_LABELS,
  SCORE_ITEM_LABELS,
} from "@/games/play-vocabulary";
import {
  TANGRAM_SCORE_MAXIMUMS,
  TANGRAM_SPEED_ZERO_SCORE_RATIO,
} from "@/games/tangram/score";
import {
  completionRuleExample,
  flipOperationExample,
  placementRuleExample,
  placeOperationExample,
  returnOperationExample,
  type TangramHowToPlayExample,
  turnOperationExample,
} from "@/games/tangram/ui/TangramHowToPlayDialog/figure-boards";
import { GoalPlayback } from "@/games/tangram/ui/TangramHowToPlayDialog/GoalPlayback";
import { TouchableExample } from "@/games/tangram/ui/TangramHowToPlayDialog/TouchableExample";
import { tangramGameIdentity } from "@/games/tangram/ui/tangram-game-identity";

type TangramHowToPlayDialogProps = {
  open: boolean;
  onClose: () => void;
  onOpenTutorial?: () => void;
};

type OperationExample = {
  text: string;
  note?: string;
  example: TangramHowToPlayExample;
};

const operationExamples: readonly OperationExample[] = [
  {
    text: "手元のピースを/押すと/右に/45度/回ります。",
    example: turnOperationExample,
  },
  {
    text: "平行四辺形の/隣のボタンを/押すと/平行四辺形が/裏返ります。",
    note: "ほかのピースは/裏返しても/回したときと/同じ形です。",
    example: flipOperationExample,
  },
  {
    text: "手元のピースを/影まで/運んで/離すと/置けます。",
    note: "影の角か/置いてあるピースの/角の/近くで/離すと/角が/ぴったり/合います。/指で/運ぶと/ピースは/指の少し上に/見えます。",
    example: placeOperationExample,
  },
  {
    text: "置いたピースを/押すと/手元に/戻ります。",
    note: "別の所へ/運んで/置き直すことも/できます。",
    example: returnOperationExample,
  },
];

const menuOperations: readonly HowToPlayMenuOperation[] = [
  {
    item: playMenuOperationItems.restart,
    text: "すべてのピースを/始めの向きで/手元に/戻します。/時間は/戻りません。",
  },
  {
    item: playMenuOperationItems.replay,
    text: "同じ問題を/最初から/やり直します。/時間も/0に/戻ります。",
  },
  {
    item: playMenuOperationItems.startNewProblem,
    text: "同じレベルの/別の問題に/変えます。",
  },
];

const keyboardKeys: readonly HowToPlayKey[] = [
  {
    keys: ["↑", "↓", "←", "→"],
    description:
      "ピースを/選びます。/Enterか/Spaceで/持ち上げたピースは/少しずつ/動かせます。",
  },
  {
    keys: ["Enter", "Space"],
    description:
      "選んだピースを/持ち上げます。/もう一度/押すと/動かした所に/置きます。",
  },
  {
    keys: ["R"],
    description:
      "手元のピースを/右に/45度/回します。/持ち上げたピースも/回せます。",
  },
  { keys: ["F"], description: "平行四辺形を/裏返します。" },
  {
    keys: ["Delete", "Backspace"],
    description: "置いたピースを/手元に/戻します。",
  },
  { keys: ["Esc"], description: "持ち上げたピースを/動かすのを/やめます。" },
];

export function TangramHowToPlayDialog({
  open,
  onClose,
  onOpenTutorial,
}: TangramHowToPlayDialogProps) {
  return (
    <HowToPlayOverlay
      open={open}
      game={tangramGameIdentity}
      description="いつも同じ/7枚のピースで/影を/すき間なく/埋める/パズルです。"
      goal={<GoalPlayback />}
      onClose={onClose}
      onOpenTutorial={onOpenTutorial}
      rules={
        <>
          <HowToPlayRule
            text="7枚のピースを/全部/使って/影を/すき間なく/埋めると/完成です。"
            note="影が/埋まれば/どんな/埋め方でも/完成です。"
            arrangement="stacked"
            examples={
              <TouchableExample
                example={completionRuleExample}
                caption="completion"
              />
            }
          />
          <HowToPlayRule
            text="影から/はみ出す所と/ほかのピースに/重なる所には/置けません。"
            note="置けない所で/離すと/ピースは/手元に/戻ります。"
            arrangement="stacked"
            examples={
              <TouchableExample
                example={placementRuleExample}
                caption="placement"
              />
            }
          />
        </>
      }
      operations={
        <>
          <HowToPlaySection title="ピースの動かし方">
            {operationExamples.map(({ text, note, example }) => (
              <li key={text}>
                <HowToPlayRule
                  headingLevel={4}
                  text={text}
                  note={note}
                  arrangement="stacked"
                  examples={<TouchableExample example={example} />}
                />
              </li>
            ))}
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
        <>
          <HowToPlaySection
            title={SCORE_ITEM_LABELS.speed}
            value={`${TANGRAM_SCORE_MAXIMUMS.speed}点`}
            lead={`問題ごとの/基準時間以内なら/満点です。/超えると/点が/下がります。/基準時間の/${TANGRAM_SPEED_ZERO_SCORE_RATIO}倍かかると/0点です。`}
          >
            <HowToPlayScoreRow
              measure="基準時間"
              text="影の輪郭に/見える角が/少ない問題ほど/長くなります。"
            />
          </HowToPlaySection>
          <HowToPlaySection
            title="点に入らないもの"
            lead={`ピースを/回すのも/裏返すのも/置き直すのも/何回/しても/点は/下がりません。/「${PLAY_OPERATION_LABELS.restart}」を/使っても/下がりません。`}
          />
        </>
      }
    />
  );
}

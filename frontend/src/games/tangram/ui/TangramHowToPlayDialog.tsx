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
  insideRuleExamples,
  moveOperationExample,
  overlapRuleExamples,
  placeOperationExample,
  returnOperationExample,
  snapOperationExamples,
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

type Operation = {
  text: string;
  note?: string;
  examples: readonly TangramHowToPlayExample[];
  caption?: "snap";
};

const operations: readonly Operation[] = [
  {
    text: "手元のピースを/押すと/右に/45度/回ります。",
    note: "影に置いたピースは/手元に/戻してから/回します。",
    examples: [turnOperationExample],
  },
  {
    text: "平行四辺形は/隣のボタンを/押すと/裏返ります。",
    note: "ほかのピースは/裏返さなくても/回すだけで/影の形に/合わせられます。/影に置いた平行四辺形は/手元に/戻してから/裏返します。",
    examples: [flipOperationExample],
  },
  {
    text: "手元のピースを/影まで/運んで/離すと/置けます。",
    note: "置ける所に/濃い形が/出たら/離します。/指で/運ぶと/ピースは/指の少し上に/見えます。",
    examples: [placeOperationExample],
  },
  {
    text: "ピースの角は/近くの角に/ぴったり/合います。",
    note: "近くに/角が/無ければ/影の輪郭の途中に/合います。",
    examples: snapOperationExamples,
    caption: "snap",
  },
  {
    text: "置いたピースを/影の中の別の所へ/運んで/離すと/置き直せます。",
    examples: [moveOperationExample],
  },
  {
    text: "置いたピースを/押すと/手元に/戻ります。",
    note: "影の外まで/運んで/離しても/戻ります。/残りのピースが/入らなくなっても/知らせは/出ません。/手元に/戻して/埋め方を/変えます。",
    examples: [returnOperationExample],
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
  {
    keys: ["F"],
    description:
      "手元の平行四辺形を/裏返します。/持ち上げた/平行四辺形も/裏返せます。",
  },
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
  const [insideFits, sticksOut] = insideRuleExamples;
  const [gapFits, overlapping] = overlapRuleExamples;
  return (
    <HowToPlayOverlay
      open={open}
      game={tangramGameIdentity}
      description="どの問題も/同じ7枚のピースで/影を/すき間なく/埋める/パズルです。"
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
            text="影の中に/ピースを/置けます。"
            note="影から/はみ出す所で/離すと/影の輪郭が/赤く/なります。/ピースは/手元に/戻ります。"
            examples={
              <>
                <TouchableExample example={insideFits} caption="placement" />
                <TouchableExample
                  example={sticksOut}
                  caption="placement"
                  blockedReason="影からはみ出す"
                />
              </>
            }
          />
          <HowToPlayRule
            text="ほかのピースに/重ならない所に/ピースを/置けます。"
            note="重なる所で/離すと/重なったピースの輪郭が/赤く/なります。"
            examples={
              <>
                <TouchableExample example={gapFits} caption="placement" />
                <TouchableExample
                  example={overlapping}
                  caption="placement"
                  blockedReason="ピースに重なる"
                />
              </>
            }
          />
        </>
      }
      operations={
        <>
          <HowToPlaySection title="ピースの動かし方">
            {operations.map(({ text, note, examples, caption }) => (
              <li key={text}>
                <HowToPlayRule
                  headingLevel={4}
                  text={text}
                  note={note}
                  examples={examples.map((example, index) => (
                    <TouchableExample
                      // biome-ignore lint/suspicious/noArrayIndexKey: 例の並びは変わらない。
                      key={index}
                      example={example}
                      caption={caption}
                    />
                  ))}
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
            lead={`問題ごとの/基準時間以内なら/満点です。/超えると/点が/下がります。/基準時間の${TANGRAM_SPEED_ZERO_SCORE_RATIO}倍/かかると/0点です。`}
          >
            <HowToPlayScoreRow
              measure="基準時間"
              text="途中まで/埋まっても/残りのピースが/入らなくなる/置き方が/多い問題ほど/長くなります。"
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

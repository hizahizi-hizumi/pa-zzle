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
  moveOperationExample,
  placementRuleExamples,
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
    text: "平行四辺形だけは/隣のボタンを/押すと/裏返ります。",
    note: "ほかのピースは/回せば/裏返したのと/同じ形に/なります。/影の上の/平行四辺形は/手元に/戻してから/裏返します。",
    example: flipOperationExample,
  },
  {
    text: "手元のピースを/影まで/運んで/離すと/置けます。",
    note: "離すと/濃い形が/出ている/所に/置かれます。/影の角や/ほかのピースの角に/ぴったり/合います。/指で/運ぶと/ピースは/指の少し上に/見えます。",
    example: placeOperationExample,
  },
  {
    text: "置いたピースも/別の所へ/運んで/離すと/置き直せます。",
    note: "近くに/合わせる角が/無い所では/影の縁の/途中に/付きます。",
    example: moveOperationExample,
  },
  {
    text: "置いたピースを/押すと/手元に/戻ります。/影の外まで/運んで/離しても/戻ります。",
    note: "残りのピースが/入らなくなったときや/向きを/変えたいときに/戻します。",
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
  { keys: ["F"], description: "手元の平行四辺形を/裏返します。" },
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
  const [fittingGap, overlappingGap] = placementRuleExamples;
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
            text="影から/はみ出さず/ほかのピースに/重ならない所に/ピースを/置けます。"
            note="置けない所で/離すと/ピースは/手元に/戻ります。/つかえた/影の縁や/ピースの縁が/赤く/なります。"
            examples={
              <>
                <TouchableExample example={fittingGap} caption="placement" />
                <TouchableExample
                  example={overlappingGap}
                  caption="placement"
                />
              </>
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
              text="置いてみても/最後まで/埋まらない/置き方が/多い問題ほど/長くなります。"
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

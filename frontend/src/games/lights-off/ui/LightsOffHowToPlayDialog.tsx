import type { ReactNode } from "react";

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
  LIGHTS_OFF_EXTRA_MOVE_PENALTY,
  LIGHTS_OFF_SCORE_MAXIMUMS,
  LIGHTS_OFF_SPEED_ZERO_SCORE_RATIO,
} from "@/games/lights-off/score";
import {
  type LightsOffArrowKeyMove,
  lightsOffArrowKeys,
} from "@/games/lights-off/ui/board/keyboard-input";
import {
  misleadingCrossExample,
  overlapReadingExample,
  pressOperationExample,
  solvedRuleExample,
  toggleRuleExample,
} from "@/games/lights-off/ui/LightsOffHowToPlayDialog/figure-boards";
import { GoalPlayback } from "@/games/lights-off/ui/LightsOffHowToPlayDialog/GoalPlayback";
import { TouchableExample } from "@/games/lights-off/ui/LightsOffHowToPlayDialog/TouchableExample";
import { lightsOffGameIdentity } from "@/games/lights-off/ui/lights-off-game-identity";
import {
  PLAY_OPERATION_LABELS,
  SCORE_ITEM_LABELS,
} from "@/games/play-vocabulary";

type LightsOffHowToPlayDialogProps = {
  open: boolean;
  onClose: () => void;
  onOpenTutorial?: () => void;
};

const { restart } = PLAY_OPERATION_LABELS;

const menuOperations: readonly HowToPlayMenuOperation[] = [
  {
    item: playMenuOperationItems.restart,
    text: "最初の盤面に/戻します。/時間は/戻りません。",
  },
  {
    item: playMenuOperationItems.replay,
    text: "同じ問題を/最初から/やり直します。/時間も/0に/戻ります。",
  },
  {
    item: playMenuOperationItems.startNewProblem,
    text: "同じレベルの別の問題に/変えます。",
  },
];

const arrowKeyLabels = {
  ArrowUp: "↑",
  ArrowDown: "↓",
  ArrowLeft: "←",
  ArrowRight: "→",
} as const satisfies Record<LightsOffArrowKeyMove["key"], string>;

// Tab と Enter・Space は、盤面のマスがボタンなのでブラウザが受け、本番の盤面の入力の定義には無い。
const keyboardKeys: readonly HowToPlayKey[] = [
  { keys: ["Tab"], description: "盤面まで/進みます。" },
  {
    keys: lightsOffArrowKeys.map(({ key }) => arrowKeyLabels[key]),
    description: "マスを/選びます。",
  },
  { keys: ["Enter", "Space"], description: "選んだマスを/押します。" },
];

const scoreItems = Object.entries(LIGHTS_OFF_SCORE_MAXIMUMS) as [
  keyof typeof LIGHTS_OFF_SCORE_MAXIMUMS,
  number,
][];

const scoreLeads = {
  accuracy: `${LIGHTS_OFF_SCORE_MAXIMUMS.accuracy}点から/最短の手数より/1手/多いごとに/${LIGHTS_OFF_EXTRA_MOVE_PENALTY}点/下がります。`,
  speed: `問題ごとの基準時間/以内なら/満点です。/基準時間の${LIGHTS_OFF_SPEED_ZERO_SCORE_RATIO}倍で/0点です。`,
} as const satisfies Record<keyof typeof LIGHTS_OFF_SCORE_MAXIMUMS, string>;

const scoreRows = {
  accuracy: (
    <HowToPlayScoreRow
      measure="手数"
      text={`続けて/同じマスを/2回/押した手は/数えません。/「${restart}」の/前の手は/数えます。`}
    />
  ),
  speed: (
    <HowToPlayScoreRow
      measure="基準時間"
      text="押すマスと/頭の中で/確かめるマスが/多い問題ほど/長くなります。"
    />
  ),
} as const satisfies Record<keyof typeof LIGHTS_OFF_SCORE_MAXIMUMS, ReactNode>;

export function LightsOffHowToPlayDialog({
  open,
  onClose,
  onOpenTutorial,
}: LightsOffHowToPlayDialogProps) {
  return (
    <HowToPlayOverlay
      open={open}
      game={lightsOffGameIdentity}
      description="マスを/押して/明かりを/全部/消す/パズルです。"
      goal={<GoalPlayback />}
      onClose={onClose}
      onOpenTutorial={onOpenTutorial}
      rules={
        <>
          <HowToPlayRule
            text="マスを/押すと/そのマスと/上下左右の明かりが/点いたり/消えたり/します。"
            arrangement="stacked"
            examples={<TouchableExample example={toggleRuleExample} />}
          />
          <HowToPlayRule
            text="明かりが/全部/消えたら/完成です。"
            arrangement="stacked"
            examples={<TouchableExample example={solvedRuleExample} judged />}
          />
          <HowToPlaySection title="解き方のコツ">
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="押して/変わる十字が/2つ/重なると/重なった所は/2回/変わって/元に/戻ります。"
                arrangement="stacked"
                examples={<TouchableExample example={overlapReadingExample} />}
              />
            </li>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="明かりが/十字に/見えても/その真ん中を/押すとは/限りません。"
                arrangement="stacked"
                examples={
                  <TouchableExample example={misleadingCrossExample} judged />
                }
              />
            </li>
          </HowToPlaySection>
        </>
      }
      operations={
        <>
          <HowToPlaySection title="押し方">
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="同じマスを/もう一度/押すと/押す前に/戻ります。"
                arrangement="stacked"
                examples={<TouchableExample example={pressOperationExample} />}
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
      scoring={scoreItems.map(([item, maximum]) => (
        <HowToPlaySection
          key={item}
          title={SCORE_ITEM_LABELS[item]}
          value={`${maximum}点`}
          lead={scoreLeads[item]}
        >
          {scoreRows[item]}
        </HowToPlaySection>
      ))}
    />
  );
}

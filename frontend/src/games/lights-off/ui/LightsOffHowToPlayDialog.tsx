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
  LIGHTS_OFF_EXTRA_MARK_PENALTY,
  LIGHTS_OFF_REMOVED_MARK_PENALTY,
  LIGHTS_OFF_SCORE_MAXIMUMS,
  LIGHTS_OFF_SPEED_INITIAL_RECOGNITION_MS,
  LIGHTS_OFF_SPEED_PER_MINIMUM_PRESS_MS,
  LIGHTS_OFF_SPEED_ZERO_SCORE_RATIO,
} from "@/games/lights-off/score";
import {
  holeRuleExample,
  solvedRuleExample,
  toggleRuleExample,
} from "@/games/lights-off/ui/LightsOffHowToPlayDialog/figure-boards";
import { GoalPlayback } from "@/games/lights-off/ui/LightsOffHowToPlayDialog/GoalPlayback";
import { TouchableExample } from "@/games/lights-off/ui/LightsOffHowToPlayDialog/TouchableExample";
import { lightsOffGameIdentity } from "@/games/lights-off/ui/lights-off-game-identity";
import {
  LIGHTS_OFF_EXTRA_MARK_LABEL,
  LIGHTS_OFF_REMOVED_MARK_LABEL,
} from "@/games/lights-off/ui/score-vocabulary";
import { SCORE_ITEM_LABELS } from "@/games/play-vocabulary";

type LightsOffHowToPlayDialogProps = {
  open: boolean;
  onClose: () => void;
  onOpenTutorial?: () => void;
};

const menuOperations: readonly HowToPlayMenuOperation[] = [
  {
    item: playMenuOperationItems.restart,
    text: "時間は/そのままで/最初の盤面に/戻します。",
  },
  {
    item: playMenuOperationItems.replay,
    text: "時間も/0に戻して/同じ問題を/最初から/やり直します。",
  },
  {
    item: playMenuOperationItems.startNewProblem,
    text: "同じレベルの/別の問題に/変えます。",
  },
];

const keyboardKeys: readonly HowToPlayKey[] = [
  { keys: ["↑", "↓", "←", "→"], description: "マスを/移ります。" },
  { keys: ["Enter"], description: "マスを/押します。" },
  { keys: ["Space"], description: "マスを/押します。" },
];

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
            text="マスを/押すと/そのマスと/上下左右の/明かりが/入れ替わります。"
            note="点いていれば/消えて、/消えていれば/点きます。"
            examples={<TouchableExample example={toggleRuleExample} />}
          />
          <HowToPlayRule
            text="マスの/抜けた/所は/押せません。/隣を/押しても/変わりません。"
            examples={<TouchableExample example={holeRuleExample} />}
          />
          <HowToPlayRule
            text="明かりが/全部/消えたら/完成です。"
            examples={
              <TouchableExample example={solvedRuleExample} showsVerdict />
            }
          />
        </>
      }
      operations={
        <>
          <HowToPlaySection
            title="マスの押し方"
            lead="押したマスには/印が/付きます。/もう一度/押すと/印が/消えて/押す前に/戻ります。/画面の上の/「6マスで消える」は/いちばん/少ない数で/全部/消せる/マスの数です。"
          />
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
            title={SCORE_ITEM_LABELS.accuracy}
            value={`${LIGHTS_OFF_SCORE_MAXIMUMS.accuracy}点`}
          >
            <HowToPlayScoreRow
              measure={LIGHTS_OFF_REMOVED_MARK_LABEL}
              deduction={`1個 −${LIGHTS_OFF_REMOVED_MARK_PENALTY}点`}
              text="印を/付けて/ほかのマスを/押した後に/消えた/印を/数えます。/「盤面を/戻す」で/消えた/印も/数えます。/付けて/すぐ/消した印は/数えません。"
            />
            <HowToPlayScoreRow
              measure={LIGHTS_OFF_EXTRA_MARK_LABEL}
              deduction={`1個 −${LIGHTS_OFF_EXTRA_MARK_PENALTY}点`}
              text="消し終えたとき/最少の数より/多い印を/数えます。"
            />
          </HowToPlaySection>
          <HowToPlaySection
            title={SCORE_ITEM_LABELS.speed}
            value={`${LIGHTS_OFF_SCORE_MAXIMUMS.speed}点`}
            lead={`基準時間以内なら/満点です。/超えると/下がります。/基準時間の/${LIGHTS_OFF_SPEED_ZERO_SCORE_RATIO}倍/かかると/0点です。`}
          >
            <HowToPlayScoreRow
              measure="基準時間"
              text={`${LIGHTS_OFF_SPEED_INITIAL_RECOGNITION_MS / 1000}秒に/最少の数/1マスごとに/${LIGHTS_OFF_SPEED_PER_MINIMUM_PRESS_MS / 1000}秒を/足した/時間です。`}
            />
          </HowToPlaySection>
        </>
      }
    />
  );
}

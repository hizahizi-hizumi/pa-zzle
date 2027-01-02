import type { ReactNode } from "react";

import {
  type HowToPlayKey,
  HowToPlayKeyTable,
} from "@/components/HowToPlayKeyTable";
import {
  type HowToPlayMenuOperation,
  HowToPlayMenuOperations,
} from "@/components/HowToPlayMenuOperations";
import { HowToPlayOperationRow } from "@/components/HowToPlayOperationRow";
import { HowToPlayOverlay } from "@/components/HowToPlayOverlay";
import { HowToPlayRule } from "@/components/HowToPlayRule";
import { HowToPlayScoreRow } from "@/components/HowToPlayScoreRow";
import { HowToPlaySection } from "@/components/HowToPlaySection";
import type { HowToPlayDialogControl } from "@/components/how-to-play-dialog-control";
import { playMenuOperationItems } from "@/components/play-menu-operations";
import { getPlaySceneAttributes } from "@/components/play-scene";
import { UndoButton } from "@/components/UndoButton";
import {
  PLAY_OPERATION_LABELS,
  SCORE_ITEM_LABELS,
} from "@/games/play-vocabulary";
import {
  calculateRopeUntanglePlayScore,
  ROPE_UNTANGLE_SCORE_MAXIMUMS,
  ROPE_UNTANGLE_SPEED_ZERO_SCORE_RATIO,
} from "@/games/rope-untangle/score";
import {
  carryOperationExample,
  coverRuleExample,
  pinRuleExample,
  pressOperationExample,
  solvedRuleExample,
  topRuleExample,
  untangledRuleExample,
} from "@/games/rope-untangle/ui/RopeUntangleHowToPlayDialog/figure-boards";
import { GoalPlayback } from "@/games/rope-untangle/ui/RopeUntangleHowToPlayDialog/GoalPlayback";
import { TouchableExample } from "@/games/rope-untangle/ui/RopeUntangleHowToPlayDialog/TouchableExample";
import { ropeUntangleGameIdentity } from "@/games/rope-untangle/ui/rope-untangle-game-identity";
import { ropeUntangleGroundDesign } from "@/games/rope-untangle/ui/rope-untangle-ground-design";

const { undo, restart } = PLAY_OPERATION_LABELS;

const menuOperations: readonly HowToPlayMenuOperation[] = [
  {
    item: playMenuOperationItems.restart,
    text: `ロープを/最初の形に/戻します。/戻す前の形へは/「${undo}」でも/戻れません。/時間と手数は/そのまま/残ります。`,
  },
  {
    item: playMenuOperationItems.replay,
    text: "同じ問題を/最初から/やり直します。/時間も手数も/0から/数え直します。",
  },
  {
    item: playMenuOperationItems.startNewProblem,
    text: "同じレベルの別の問題に/変えます。",
  },
];

const keyboardKeys: readonly HowToPlayKey[] = [
  { keys: ["Tab"], description: "盤面まで/進みます。" },
  { keys: ["↑", "↓", "←", "→"], description: "隣の穴へ/移ります。" },
  {
    keys: ["Enter", "Space"],
    description:
      "今いる穴の/ロープの端を/選びます。/端を選んだ後に/空いた穴で/押すと/そこへ/動かします。",
  },
  { keys: ["Esc"], description: "端を/選ぶのを/やめます。" },
];

const scoreItems = Object.entries(ROPE_UNTANGLE_SCORE_MAXIMUMS) as [
  keyof typeof ROPE_UNTANGLE_SCORE_MAXIMUMS,
  number,
][];

/** 余分な手の数だけで決まる点なので、最短手数はどの問題のものでもよい。 */
function calculateEfficiencyAfterExtraMoves(extraMoveCount: number): number {
  const workload = {
    minimumMoveCount: 1,
    lookaheadMoveCount: 1,
    setAsideMoveCount: 0,
  };
  return calculateRopeUntanglePlayScore({
    elapsedMs: 0,
    moveCount: workload.minimumMoveCount + extraMoveCount,
    workload,
  }).breakdown.efficiency;
}

/** 問題集のレベル1とレベル5の、いちばん短い基準時間と長い基準時間。 */
const speedReferenceTimes = {
  "1": { shortest: "34秒", longest: "42秒" },
  "5": { shortest: "1分22秒", longest: "3分1秒" },
} as const;

const scoreLeads = {
  efficiency: `手数が/最短なら/満点です。/最短より/1手/多いと/${calculateEfficiencyAfterExtraMoves(1)}点・/2手/多いと/${calculateEfficiencyAfterExtraMoves(2)}点です。/手数が/増えるほど/1手ごとの/減り方は/小さくなり/10手/多いと/${calculateEfficiencyAfterExtraMoves(10)}点です。`,
  speed: `問題ごとの基準時間/以内なら/満点です。/超えると/だんだん/点が/下がります。/基準時間の${ROPE_UNTANGLE_SPEED_ZERO_SCORE_RATIO}倍で/0点です。`,
} as const satisfies Record<keyof typeof ROPE_UNTANGLE_SCORE_MAXIMUMS, string>;

const scoreRows = {
  efficiency: (
    <>
      <HowToPlayScoreRow
        measure="手数"
        text="ロープの端を/1回/動かすと/1手です。/同じ端を/続けて/動かしても/1回ごとに/数えます。"
      />
      <HowToPlayScoreRow
        measure={`「${undo}」・/「${restart}」`}
        text="押すこと自体では/点は/下がりません。/取り消した手も/盤面を/戻す前の手も/手数に/残るので/その分は/点が/下がります。"
      />
    </>
  ),
  speed: (
    <HowToPlayScoreRow
      measure="基準時間"
      text={`最短の手数が/多い問題ほど/長くなります。/先の手まで/考えて/動かす所が/多い問題でも/長くなります。/レベル1の問題では/${speedReferenceTimes["1"].shortest}から/${speedReferenceTimes["1"].longest}・/レベル5の問題では/${speedReferenceTimes["5"].shortest}から/${speedReferenceTimes["5"].longest}です。`}
    />
  ),
} as const satisfies Record<
  keyof typeof ROPE_UNTANGLE_SCORE_MAXIMUMS,
  ReactNode
>;

function ignoreFigurePress() {}

export function RopeUntangleHowToPlayDialog({
  open,
  onClose,
  onOpenTutorial,
}: HowToPlayDialogControl) {
  return (
    <HowToPlayOverlay
      open={open}
      game={ropeUntangleGameIdentity}
      description="絡まった/ロープの端を/空いた穴へ/動かして/全部/ほどく/パズルです。"
      goal={<GoalPlayback />}
      onClose={onClose}
      onOpenTutorial={onOpenTutorial}
      rules={
        <>
          <HowToPlayRule
            text="上に/ほかのロープが/乗っていない/ロープを/動かせます。"
            note="下にあるロープの端を/押すと/上に/乗っているロープが/赤くなります。"
            arrangement="stacked"
            examples={
              <TouchableExample example={coverRuleExample} caption="marks" />
            }
          />
          <HowToPlayRule
            text="ロープを/動かすと/いちばん上に/乗ります。"
            arrangement="stacked"
            examples={
              <TouchableExample example={topRuleExample} caption="marks" />
            }
          />
          <HowToPlayRule
            text="どのロープも/重ならない形に/すると/完成です。"
            arrangement="stacked"
            examples={
              <TouchableExample example={solvedRuleExample} caption="solved" />
            }
          />
          <HowToPlayRule
            text="ほかのロープと/重ならなくなった/ロープは/色が/変わります。"
            note="色が/変わったロープも/穴を/ふさいだまま/残ります。/もう一度/動かすことも/できます。"
            arrangement="stacked"
            examples={<TouchableExample example={untangledRuleExample} />}
          />
          <HowToPlaySection title="レベル4と5の問題に出るもの">
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="四角い板で/端を/留めてあるロープは/反対の端だけを/動かせます。"
                note="留めてある端を/押すと/四角い板が/赤い線で/囲まれます。"
                arrangement="stacked"
                examples={
                  <TouchableExample example={pinRuleExample} caption="marks" />
                }
              />
            </li>
          </HowToPlaySection>
        </>
      }
      operations={
        <>
          <HowToPlaySection title="動かし方">
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="ロープの端を/空いた穴まで/運んで/離します。/空いた穴なら/どこへでも/動かせます。"
                note="空いた穴の外で/離すと/元の穴へ/戻ります。"
                arrangement="stacked"
                examples={<TouchableExample example={carryOperationExample} />}
              />
            </li>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="ロープの端を/押して/選んでから/空いた穴を/押しても/動かせます。"
                note="端を/選んでいる間は/空いた穴に/輪が/付きます。/選んだ端を/もう一度/押すか/穴の無い所を/押すと/選ぶのを/やめます。"
                arrangement="stacked"
                examples={<TouchableExample example={pressOperationExample} />}
              />
            </li>
          </HowToPlaySection>
          <HowToPlaySection title="やり直し">
            <HowToPlayOperationRow
              visual={
                <span
                  aria-hidden="true"
                  inert
                  className="flex"
                  {...getPlaySceneAttributes(ropeUntangleGroundDesign)}
                >
                  <UndoButton disabled={false} onUndo={ignoreFigurePress} />
                </span>
              }
              text={`「${undo}」を/押すと/最後に/動かした端が/元の穴へ/戻ります。`}
              note="時間と手数は/そのまま/残ります。"
            />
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

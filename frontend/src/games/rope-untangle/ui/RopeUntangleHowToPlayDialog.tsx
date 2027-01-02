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
  remainingRuleExample,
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
    text: `ロープだけを/最初の形に/戻します。/時間と手数は/戻らず/「${undo}」で/取り消すことも/できません。`,
  },
  {
    item: playMenuOperationItems.replay,
    text: "同じ問題を/最初から/やり直します。/時間と手数も/0に/戻ります。",
  },
  {
    item: playMenuOperationItems.startNewProblem,
    text: "同じレベルの別の問題に/変えます。",
  },
];

const keyboardKeys: readonly HowToPlayKey[] = [
  { keys: ["Tab"], description: "何回か/押すと/盤面の穴へ/移ります。" },
  { keys: ["↑", "↓", "←", "→"], description: "隣の穴へ/移ります。" },
  {
    keys: ["Enter", "Space"],
    description:
      "今いる穴に/あるロープの端を/選びます。/空いた穴へ/移って/もう一度/押すと/端を/動かせます。",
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
  efficiency: `手数が/最短なら/満点です。/最短より/1手/多いと/${calculateEfficiencyAfterExtraMoves(1)}点・/2手/多いと/${calculateEfficiencyAfterExtraMoves(2)}点・/10手/多いと/${calculateEfficiencyAfterExtraMoves(10)}点と/だんだん/ゆるやかに/下がります。`,
  speed: `問題ごとの基準時間/以内なら/満点です。/超えると/だんだん/点が/下がります。/基準時間の${ROPE_UNTANGLE_SPEED_ZERO_SCORE_RATIO}倍で/0点です。`,
} as const satisfies Record<keyof typeof ROPE_UNTANGLE_SCORE_MAXIMUMS, string>;

const scoreRows = {
  efficiency: (
    <>
      <HowToPlayScoreRow
        measure="手数"
        text="ロープの端を/動かすたびに/1手と/数えます。/動かせない端を/押したときと/元の穴へ/戻ったときは/数えません。"
      />
      <HowToPlayScoreRow
        measure={`「${undo}」・/「${restart}」`}
        text="押しても/手数は/増えません。/取り消した手と/盤面を/戻す前の手は/手数から/減らないので/その分/点が/下がります。"
      />
    </>
  ),
  speed: (
    <HowToPlayScoreRow
      measure="基準時間"
      text={`最短の手数や/先の手まで/考える場面が/多い問題ほど/長くなります。/レベル1の問題は/${speedReferenceTimes["1"].shortest}から/${speedReferenceTimes["1"].longest}・/レベル5の問題は/${speedReferenceTimes["5"].shortest}から/${speedReferenceTimes["5"].longest}です。`}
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
      description="ロープの端を/空いた穴へ/動かして/絡まったロープを/全部/ほどく/パズルです。"
      goal={<GoalPlayback />}
      onClose={onClose}
      onOpenTutorial={onOpenTutorial}
      rules={
        <>
          <HowToPlayRule
            text="上に/何も/乗っていない/ロープなら/端を/動かせます。"
            note="動かせない/ロープの端を/押すと/上に/乗っているロープが/赤くなります。"
            arrangement="stacked"
            examples={
              <TouchableExample example={coverRuleExample} caption="marks" />
            }
          />
          <HowToPlayRule
            text="端を/動かしたロープは/いちばん上に/乗ります。"
            arrangement="stacked"
            examples={
              <TouchableExample example={topRuleExample} caption="marks" />
            }
          />
          <HowToPlayRule
            text="どのロープも/ほかのロープと/重ならないように/すると/完成です。"
            arrangement="stacked"
            examples={
              <TouchableExample
                example={solvedRuleExample}
                caption="unfinished"
              />
            }
          />
          <HowToPlayRule
            text="ほかのロープと/重ならなくなった/ロープは/色が/変わります。"
            note="始めから/重なっていない/ロープも/同じ色です。"
            arrangement="stacked"
            examples={<TouchableExample example={untangledRuleExample} />}
          />
          <HowToPlayRule
            text="色が/変わったロープも/消えずに/残り/端を/動かせます。"
            note="残っているロープの端がある/穴へは/ほかの端を/動かせません。"
            arrangement="stacked"
            examples={<TouchableExample example={remainingRuleExample} />}
          />
          <HowToPlaySection
            title="四角い板で/留めた端"
            lead="レベル4と/レベル5の問題に/出ます。"
          >
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="片方の端を/四角い板で/留めてあるロープは/反対の端だけを/動かせます。"
                note="四角い板を/押すと/まわりに/赤い線が/出ます。/上に/ロープが/乗っていても/赤くなるのは/板の/まわりだけです。"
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
                text="ロープの端を/押したまま/空いた穴まで/運んで/離すと/動かせます。/空いた穴なら/どこへでも/動かせます。"
                note="運んでいる間は/空いた穴に/輪が/付きます。/空いた穴以外で/離すと/端が/元の穴へ/戻ります。"
                arrangement="stacked"
                examples={<TouchableExample example={carryOperationExample} />}
              />
            </li>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="運ぶ代わりに/ロープの端を/押して/選んでから/空いた穴を/押しても/動かせます。"
                note="ほかの動かせる端を/押すと/その端を/選び直せます。/選ぶのを/やめるときは/選んだ端か/動かせない端か/穴の無い所を/押します。"
                arrangement="stacked"
                examples={<TouchableExample example={pressOperationExample} />}
              />
            </li>
          </HowToPlaySection>
          <HowToPlaySection
            title="やり直し"
            lead="途中で/解けなくなることは/ありません。/どの形からでも/最後まで/ほどけます。"
          >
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
              text={`「${undo}」を/押すと/動かす前の形に/1手ずつ/戻ります。`}
              note="時間と手数は/元に/戻りません。"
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

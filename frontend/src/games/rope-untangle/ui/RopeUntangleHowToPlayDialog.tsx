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
import { formatDurationInWords } from "@/lib/format-elapsed-time";

const { undo, restart } = PLAY_OPERATION_LABELS;

const menuOperations: readonly HowToPlayMenuOperation[] = [
  {
    item: playMenuOperationItems.restart,
    text: `ロープを/最初の形に/戻して/時間と手数は/そのまま/続けます。/戻した後は/「${undo}」で/取り消せません。`,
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
  { keys: ["Tab"], description: "何回か/押すと/盤面の穴に/枠が/付きます。" },
  { keys: ["↑", "↓", "←", "→"], description: "枠が/隣の穴へ/移ります。" },
  {
    keys: ["Enter", "Space"],
    description:
      "枠の付いた端を/選びます。/空いた穴へ/枠を/移して/もう一度/押すと/端を/そこへ/動かせます。",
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
const speedReferenceMs = {
  "1": [34_000, 42_000],
  "5": [82_000, 181_000],
} as const;

function describeSpeedReferenceRange(
  level: keyof typeof speedReferenceMs,
): string {
  return speedReferenceMs[level].map(formatDurationInWords).join("から/");
}

const scoreLeads = {
  efficiency: `手数が/最短なら/満点です。/最短より/1手/多いと/${calculateEfficiencyAfterExtraMoves(1)}点・/2手/多いと/${calculateEfficiencyAfterExtraMoves(2)}点・/10手/多いと/${calculateEfficiencyAfterExtraMoves(10)}点です。`,
  speed: `問題ごとの基準時間/以内なら/満点です。/超えると/だんだん/点が/下がって/基準時間の${ROPE_UNTANGLE_SPEED_ZERO_SCORE_RATIO}倍で/0点に/なります。`,
} as const satisfies Record<keyof typeof ROPE_UNTANGLE_SCORE_MAXIMUMS, string>;

const scoreRows = {
  efficiency: (
    <>
      <HowToPlayScoreRow
        measure="手数"
        text="ロープの端を/動かすたびに/1手と/数えます。/動かせない端を/押したときと/運んだ端が/元の穴へ/戻ったときは/数えません。"
      />
      <HowToPlayScoreRow
        measure={`「${undo}」・/「${restart}」`}
        text="押しても/手数は/増えも/減りも/しません。/戻す前に/動かした分も/手数に/残るので/その分/点が/下がります。"
      />
    </>
  ),
  speed: (
    <HowToPlayScoreRow
      measure="基準時間"
      text={`最短でも/手数が/多い問題や/先の手まで/考える場面が/多い問題ほど/長くなります。/レベル1は/${describeSpeedReferenceRange("1")}で/レベル5は/${describeSpeedReferenceRange("5")}です。`}
    />
  ),
} as const satisfies Record<
  keyof typeof ROPE_UNTANGLE_SCORE_MAXIMUMS,
  ReactNode
>;

type RopeUntangleHowToPlayDialogProps = HowToPlayDialogControl;

function ignoreFigurePress() {}

export function RopeUntangleHowToPlayDialog({
  open,
  onClose,
  onOpenTutorial,
}: RopeUntangleHowToPlayDialogProps) {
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
            note="上に/ロープが/乗っていて/動かせない端を/押すと/乗っているロープが/赤くなります。"
            arrangement="stacked"
            examples={
              <TouchableExample example={coverRuleExample} caption="marks" />
            }
          />
          <HowToPlayRule
            text="端を/動かすと/そのロープが/いちばん上に/乗ります。"
            note="下に/なったロープの端は/動かせなくなります。"
            arrangement="stacked"
            examples={
              <TouchableExample example={topRuleExample} caption="marks" />
            }
          />
          <HowToPlayRule
            text="ロープの重なりを/全部/なくすと/完成です。"
            arrangement="stacked"
            examples={
              <TouchableExample
                example={solvedRuleExample}
                caption="progress"
              />
            }
          />
          <HowToPlayRule
            text="ほかのロープと/重ならなくなった/ロープは/色が/変わります。"
            note="色が/変わった後も/端を/動かせます。"
            arrangement="stacked"
            examples={<TouchableExample example={untangledRuleExample} />}
          />
          <HowToPlaySection
            title="四角い板で/留めた端"
            lead="レベル4と/レベル5の問題に/出ます。"
          >
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="片方の端が/四角い板で/留めてあるロープは/反対の端だけ/動かせます。"
                note="四角い板を/押すと/板のまわりに/赤い線が/出ます。"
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
                text="ロープの端を/押したまま/運んで/空いた穴で/離すと/端が/その穴へ/動きます。"
                note="端を/運んでいる間と/選んでいる間は/動かせる穴に/輪が/付きます。/ほかの所で/離すと/端が/元の穴へ/戻ります。"
                arrangement="stacked"
                examples={<TouchableExample example={carryOperationExample} />}
              />
            </li>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="端を/運ばずに/押すだけでも/動かせます。/ロープの端を/押して/選んでから/空いた穴を/押します。"
                note="ほかの動かせる端を/押すと/選んだ端が/そちらに/変わります。/選んだ端・/動かせない端・/穴の無い所の/どれかを/押すと/選ぶのを/やめられます。"
                arrangement="stacked"
                examples={<TouchableExample example={pressOperationExample} />}
              />
            </li>
          </HowToPlaySection>
          <HowToPlaySection
            title="やり直し"
            lead="途中で/どんな形に/なっても/そこから/全部/ほどけます。"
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

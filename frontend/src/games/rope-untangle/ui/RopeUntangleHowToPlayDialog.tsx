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
  ROPE_UNTANGLE_HALF_SCORE_EXTRA_MOVES,
  ROPE_UNTANGLE_SCORE_MAXIMUMS,
  ROPE_UNTANGLE_SPEED_ZERO_SCORE_RATIO,
} from "@/games/rope-untangle/score";
import {
  coverRuleExample,
  moveOperationExample,
  pinRuleExample,
  solvedRuleExample,
} from "@/games/rope-untangle/ui/RopeUntangleHowToPlayDialog/figure-boards";
import { GoalPlayback } from "@/games/rope-untangle/ui/RopeUntangleHowToPlayDialog/GoalPlayback";
import { TouchableExample } from "@/games/rope-untangle/ui/RopeUntangleHowToPlayDialog/TouchableExample";
import { ropeUntangleGameIdentity } from "@/games/rope-untangle/ui/rope-untangle-game-identity";
import { ropeUntangleGroundDesign } from "@/games/rope-untangle/ui/rope-untangle-ground-design";

const { undo, restart } = PLAY_OPERATION_LABELS;

const menuOperations: readonly HowToPlayMenuOperation[] = [
  {
    item: playMenuOperationItems.restart,
    text: "ロープを/最初の形に/戻します。/時間と手数は/戻りません。",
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
  { keys: ["Tab"], description: "盤面まで/進みます。" },
  { keys: ["↑", "↓", "←", "→"], description: "穴を/選びます。" },
  {
    keys: ["Enter", "Space"],
    description:
      "端を/つまみます。/つまんだ後に/空いた穴で押すと/そこへ/動かします。",
  },
  { keys: ["Esc"], description: "つまんだ端を/離します。" },
];

const scoreItems = Object.entries(ROPE_UNTANGLE_SCORE_MAXIMUMS) as [
  keyof typeof ROPE_UNTANGLE_SCORE_MAXIMUMS,
  number,
][];

const scoreLeads = {
  efficiency: `手数が/最短なら/満点です。/最短より/${ROPE_UNTANGLE_HALF_SCORE_EXTRA_MOVES}手/多いと/半分に/なります。`,
  speed: `問題ごとの基準時間/以内なら/満点です。/基準時間の${ROPE_UNTANGLE_SPEED_ZERO_SCORE_RATIO}倍で/0点です。`,
} as const satisfies Record<keyof typeof ROPE_UNTANGLE_SCORE_MAXIMUMS, string>;

const scoreRows = {
  efficiency: (
    <HowToPlayScoreRow
      measure="手数"
      text={`端を/1回/動かすと/1手です。/「${undo}」で/取り消した手も/「${restart}」の/前の手も/数えます。`}
    />
  ),
  speed: (
    <HowToPlayScoreRow
      measure="基準時間"
      text="最短の手数が/多い問題や/先を長く読む/問題ほど/長くなります。"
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
      description="絡まった/ロープを/全部/ほどく/パズルです。"
      goal={<GoalPlayback />}
      onClose={onClose}
      onOpenTutorial={onOpenTutorial}
      rules={
        <>
          <HowToPlayRule
            text="上に/ほかのロープが/乗っているロープは/動かせません。/動かしたロープは/いちばん上に/乗ります。"
            arrangement="stacked"
            examples={<TouchableExample example={coverRuleExample} />}
          />
          <HowToPlayRule
            text="どのロープも/重ならなくなったら/完成です。"
            note="ほどけたロープは/色が変わります。/ほどけた後も/動かせます。"
            arrangement="stacked"
            examples={<TouchableExample example={solvedRuleExample} judged />}
          />
          <HowToPlaySection title="レベル4と5の問題に出るもの">
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="四角い板で/留めた端は/動かせません。/反対の端は/動かせます。"
                arrangement="stacked"
                examples={<TouchableExample example={pinRuleExample} />}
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
                text="ロープの端を/つまんで/空いた穴へ/運びます。"
                note="端を/押してから/空いた穴を/押しても/動かせます。"
                arrangement="stacked"
                examples={<TouchableExample example={moveOperationExample} />}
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
              text={`「${undo}」を/押すと/最後の1手を/取り消せます。`}
              note="時間と手数は/戻りません。"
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

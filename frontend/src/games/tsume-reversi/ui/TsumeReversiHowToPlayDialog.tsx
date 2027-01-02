import type { ReactNode } from "react";

import { HowToPlayGoalFrame } from "@/components/HowToPlayGoalFrame";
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
import { playMenuOperationItems } from "@/components/play-menu-operations";
import { UndoButton } from "@/components/UndoButton";
import {
  PLAY_OPERATION_LABELS,
  SCORE_ITEM_LABELS,
} from "@/games/play-vocabulary";
import {
  TSUME_REVERSI_SCORE_MAXIMUMS,
  TSUME_REVERSI_SPEED_ZERO_SCORE_RATIO,
  TSUME_REVERSI_WRONG_MOVE_PENALTY,
} from "@/games/tsume-reversi/score";
import {
  type TsumeReversiArrowKeyMove,
  tsumeReversiArrowKeys,
} from "@/games/tsume-reversi/ui/board/keyboard-input";
import {
  flipRuleExample,
  goalBoard,
  replyRuleExample,
} from "@/games/tsume-reversi/ui/TsumeReversiHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/tsume-reversi/ui/TsumeReversiHowToPlayDialog/HowToPlayFigure";
import { TouchableExample } from "@/games/tsume-reversi/ui/TsumeReversiHowToPlayDialog/TouchableExample";
import { tsumeReversiGameIdentity } from "@/games/tsume-reversi/ui/tsume-reversi-game-identity";

type TsumeReversiHowToPlayDialogProps = {
  open: boolean;
  onClose: () => void;
  onOpenTutorial?: () => void;
};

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
} as const satisfies Record<TsumeReversiArrowKeyMove["key"], string>;

// Tab と Enter・Space は、盤面のマスがボタンなのでブラウザが受け、本番の盤面の入力の定義には無い。
const keyboardKeys: readonly HowToPlayKey[] = [
  { keys: ["Tab"], description: "盤面まで/進みます。" },
  {
    keys: tsumeReversiArrowKeys.map(({ key }) => arrowKeyLabels[key]),
    description: "マスを/選びます。",
  },
  { keys: ["Enter", "Space"], description: "選んだマスに/黒を/置きます。" },
];

const scoreItems = Object.entries(TSUME_REVERSI_SCORE_MAXIMUMS) as [
  keyof typeof TSUME_REVERSI_SCORE_MAXIMUMS,
  number,
][];

const scoreLeads = {
  accuracy: `${TSUME_REVERSI_SCORE_MAXIMUMS.accuracy}点から/はずれの手/1回ごとに/${TSUME_REVERSI_WRONG_MOVE_PENALTY}点/下がります。`,
  speed: `問題ごとの基準時間/以内なら/満点です。/基準時間の${TSUME_REVERSI_SPEED_ZERO_SCORE_RATIO}倍で/0点です。`,
} as const satisfies Record<keyof typeof TSUME_REVERSI_SCORE_MAXIMUMS, string>;

const scoreRows = {
  accuracy: (
    <HowToPlayScoreRow
      measure="はずれの手"
      text="白の打ち返しによっては/全部黒に/できなくなる/手です。/解き終えるまで/知らせません。"
    />
  ),
  speed: (
    <HowToPlayScoreRow
      measure="基準時間"
      text="黒を/置く回数が/多い問題ほど/長くなります。"
    />
  ),
} as const satisfies Record<
  keyof typeof TSUME_REVERSI_SCORE_MAXIMUMS,
  ReactNode
>;

function ignorePress() {}

export function TsumeReversiHowToPlayDialog({
  open,
  onClose,
  onOpenTutorial,
}: TsumeReversiHowToPlayDialogProps) {
  return (
    <HowToPlayOverlay
      open={open}
      game={tsumeReversiGameIdentity}
      description="黒を/置いて/盤面の石を/全部/黒にする/パズルです。"
      goal={
        <HowToPlayGoalFrame
          board={
            <div role="img" aria-label="ゴールの盤面">
              <HowToPlayFigure board={goalBoard} size="goal" />
            </div>
          }
          skippable={false}
          skipLabel=""
          onSkip={ignorePress}
          replayable={false}
          onReplay={ignorePress}
        />
      }
      onClose={onClose}
      onOpenTutorial={onOpenTutorial}
      rules={
        <>
          <HowToPlayRule
            text="黒と/黒で/白を/はさめる/マスに/置くと/はさんだ白が/黒に/変わります。/白が/無くなれば/完成です。"
            arrangement="stacked"
            examples={<TouchableExample example={flipRuleExample} judged />}
          />
          <HowToPlayRule
            text="黒を/置くと/白が/打ち返します。/打てる所が/無いほうは/休みになります。"
            arrangement="stacked"
            examples={<TouchableExample example={replyRuleExample} />}
          />
        </>
      }
      operations={
        <>
          <HowToPlaySection title="やり直し">
            <HowToPlayOperationRow
              visual={
                <span aria-hidden="true" inert className="flex">
                  <UndoButton disabled={false} onUndo={ignorePress} />
                </span>
              }
              text={`「${PLAY_OPERATION_LABELS.undo}」で/黒の1手と/その後の/白の手を/まとめて/戻します。`}
              note="黒も/白も/打てなくなったら/戻して/別の手を/探します。"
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

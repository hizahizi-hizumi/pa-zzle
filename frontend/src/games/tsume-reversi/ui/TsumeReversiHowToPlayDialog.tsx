import type { ReactNode } from "react";

import { HowToPlayExample } from "@/components/HowToPlayExample";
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
  countTsumeReversiWrongMovesToZeroAccuracy,
  TSUME_REVERSI_SCORE_MAXIMUMS,
  TSUME_REVERSI_SPEED_ZERO_SCORE_RATIO,
  TSUME_REVERSI_WRONG_MOVE_PENALTY,
} from "@/games/tsume-reversi/score";
import {
  type TsumeReversiArrowKeyMove,
  tsumeReversiArrowKeys,
} from "@/games/tsume-reversi/ui/board/keyboard-input";
import {
  choiceExample,
  completionRuleExample,
  cornerExample,
  flipRuleExample,
  passRuleExample,
  placementOperationExample,
  replyRuleExample,
  stuckFigureBoard,
} from "@/games/tsume-reversi/ui/TsumeReversiHowToPlayDialog/figure-boards";
import { GoalPlayback } from "@/games/tsume-reversi/ui/TsumeReversiHowToPlayDialog/GoalPlayback";
import { HowToPlayFigure } from "@/games/tsume-reversi/ui/TsumeReversiHowToPlayDialog/HowToPlayFigure";
import { TouchableExample } from "@/games/tsume-reversi/ui/TsumeReversiHowToPlayDialog/TouchableExample";
import { tsumeReversiGameIdentity } from "@/games/tsume-reversi/ui/tsume-reversi-game-identity";

type TsumeReversiHowToPlayDialogProps = {
  open: boolean;
  onClose: () => void;
  onOpenTutorial?: () => void;
};

const { undo, restart } = PLAY_OPERATION_LABELS;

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
  accuracy: `はずれの手/${countTsumeReversiWrongMovesToZeroAccuracy()}回で/0点です。`,
  speed: `問題ごとの基準時間/以内なら/満点です。/基準時間の${TSUME_REVERSI_SPEED_ZERO_SCORE_RATIO}倍で/0点です。`,
} as const satisfies Record<keyof typeof TSUME_REVERSI_SCORE_MAXIMUMS, string>;

const scoreRows = {
  accuracy: (
    <>
      <HowToPlayScoreRow
        measure="はずれの手"
        deduction={`1回 −${TSUME_REVERSI_WRONG_MOVE_PENALTY}点`}
        text="白の打ち返しによっては/全部/黒に/できなくなる/マスに/黒を/置くと/1回です。/完成するまで/知らせません。"
      />
      <HowToPlayScoreRow
        measure="数えない/はずれの手"
        text={`白が/打ち返す前に/「${undo}」で/戻せば/数えません。/同じ盤面で/同じマスに/もう一度/置いても/数えません。`}
      />
      <HowToPlayScoreRow
        measure={`「${undo}」・/「${restart}」`}
        text="使っても/点は/下がりません。"
      />
    </>
  ),
  speed: (
    <HowToPlayScoreRow
      measure="基準時間"
      text="黒と白が/打つ回数と/先まで/読む手が/多い問題ほど/長くなります。"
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
      description="黒を/置いて/白を/はさんで/盤面の石を/全部/黒にする/パズルです。"
      goal={<GoalPlayback />}
      onClose={onClose}
      onOpenTutorial={onOpenTutorial}
      rules={
        <>
          <HowToPlayRule
            text="縦・横・斜めに/黒と黒で/白を/はさめるマスに/黒を/置けます。/はさんだ白は/全部/黒に/変わります。"
            arrangement="stacked"
            examples={<TouchableExample example={flipRuleExample} />}
          />
          <HowToPlayRule
            text="盤面から/白が/無くなれば/完成です。/空いたマスが/残っていても/完成します。"
            arrangement="stacked"
            examples={<TouchableExample example={completionRuleExample} />}
          />
          <HowToPlayRule
            text="黒を/置くと/次は/白が/打ち返します。/白に/はさまれた黒は/白に/変わります。"
            note="盤面の外に/ある石が/次に/打つ色です。"
            arrangement="stacked"
            examples={<TouchableExample example={replyRuleExample} />}
          />
          <HowToPlayRule
            text="白の/打てるマスが/無いときは/白が/休みになって/続けて/黒を/置けます。/黒の/打てるマスが/無いときは/白が/続けて/打ちます。"
            arrangement="stacked"
            examples={<TouchableExample example={passRuleExample} />}
          />
          <HowToPlaySection title="解き方のコツ">
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="白が/たくさん/変わるマスが/いいとは/限りません。/白の/打てるマスが/無くなるマスを/探します。"
                arrangement="stacked"
                examples={<TouchableExample example={choiceExample} />}
              />
            </li>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="角に/置かれた白は/はさめないので/もう/黒に/できません。/白に/角を/取られないマスを/選びます。"
                arrangement="stacked"
                examples={<TouchableExample example={cornerExample} />}
              />
            </li>
          </HowToPlaySection>
        </>
      }
      operations={
        <>
          <HowToPlaySection title="置き方">
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="置きたいマスを/押すと/黒の石が/置かれます。/白を/はさめないマスを/押しても/石は/残りません。"
                arrangement="stacked"
                examples={
                  <TouchableExample example={placementOperationExample} />
                }
              />
            </li>
          </HowToPlaySection>
          <HowToPlaySection title="やり直し">
            <HowToPlayOperationRow
              visual={
                <span aria-hidden="true" inert className="flex">
                  <UndoButton disabled={false} onUndo={ignorePress} />
                </span>
              }
              text={`「${undo}」で/最後に/置いた黒と/その後に/打たれた白を/まとめて/戻します。`}
              note="時間は/戻りません。"
            />
            <HowToPlayMenuOperations operations={menuOperations} />
          </HowToPlaySection>
          <HowToPlaySection title="どちらも打てないとき">
            <li>
              <HowToPlayRule
                headingLevel={4}
                text={`白が/残ったまま/黒も白も/打てなくなると/残った白が/囲まれます。/「${undo}」で/戻して/別のマスを/選びます。`}
                arrangement="stacked"
                resettable={false}
                examples={
                  <HowToPlayExample
                    figure={
                      <div inert>
                        <HowToPlayFigure
                          board={stuckFigureBoard}
                          size="example"
                          remainingWhitesShown
                        />
                      </div>
                    }
                  />
                }
              />
            </li>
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

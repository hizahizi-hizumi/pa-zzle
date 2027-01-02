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
  blackPassRuleExample,
  choiceExample,
  completionRuleExample,
  cornerExample,
  flipRuleExample,
  placementOperationExample,
  replyRuleExample,
  stuckFigureBoard,
  whitePassRuleExample,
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
    text: "同じ問題を/最初から/やり直します。/時間と/はずれの手の回数も/0に/戻ります。",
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
  { keys: ["Tab"], description: "盤面に/移ります。" },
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
        text="白に/うまく/置かれると/全部/黒に/できなくなるマスに/黒を/置くと/1回です。/はずれの手の回数は/完成した後に/分かります。"
      />
      <HowToPlayScoreRow
        measure="数えない/はずれの手"
        text="白の番の/うちに/戻した手は/数えません。/白が/休みに/なった手は/すぐに/戻しても/数えます。/全部/黒に/できなくなった後に/置いた手も/数えません。/同じ盤面で/同じマスに/何度/置いても/1回だけ/数えます。"
      />
      <HowToPlayScoreRow
        measure={`「${undo}」・/「${restart}」・/置けないマスを/押した回数`}
        text="点には/入りません。"
      />
    </>
  ),
  speed: (
    <HowToPlayScoreRow
      measure="基準時間"
      text="黒と白が/置く回数が/多い問題ほど/長くなります。/先の手を/たくさん/読む問題も/長くなります。"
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
      description="黒と黒で/白を/はさんで/盤面の石を/全部/黒に変える/パズルです。"
      goal={<GoalPlayback />}
      onClose={onClose}
      onOpenTutorial={onOpenTutorial}
      rules={
        <>
          <HowToPlayRule
            text="黒と黒で/白を/縦・横・斜めに/はさめるマスに/黒を/置けます。/はさんだ白は/全部/黒に/変わります。"
            arrangement="stacked"
            examples={<TouchableExample example={flipRuleExample} />}
          />
          <HowToPlayRule
            text="盤面の石が/全部/黒に/なれば/完成です。/空いたマスは/残っていても/かまいません。"
            arrangement="stacked"
            examples={<TouchableExample example={completionRuleExample} />}
          />
          <HowToPlayRule
            text="黒を/置くと/次は/白の番です。/白も/黒を/はさんで/白に/変えます。"
            note="次に/置く色の石が/盤面の外に/出ます。/白が/最後に/置いた石には/黒い点が/付きます。"
            arrangement="stacked"
            examples={<TouchableExample example={replyRuleExample} />}
          />
          <HowToPlayRule
            text="白が/どこにも/置けないときは/白は/休みです。/続けて/黒を/置けます。"
            note="休みになった色の石が/盤面で/揺れます。"
            arrangement="stacked"
            examples={<TouchableExample example={whitePassRuleExample} />}
          />
          <HowToPlayRule
            text="黒を/どこにも/置けないときは/黒が/休みです。/白が/続けて/置きます。"
            arrangement="stacked"
            examples={<TouchableExample example={blackPassRuleExample} />}
          />
          <HowToPlaySection
            title="解き方のコツ"
            lead="白は/全部/黒に/されない置き方が/あれば/必ず/そこに/置きます。/同じ盤面では/いつも/同じマスに/置きます。"
          >
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="黒に/変わる白が/多いマスほど/いいとは/限りません。/黒を/置くと/白が/休みになるマスを/探します。"
                note="黒を/置いた後の/空いたマスを/1つずつ/見ます。/どこに/白を/置いても/黒を/はさめなければ/白は/休みです。"
                arrangement="stacked"
                examples={<TouchableExample example={choiceExample} />}
              />
            </li>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="角の白は/はさめないので/最後まで/白のまま/残ります。/黒を/置いた後に/白に/角を/取られないマスを/選びます。"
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
                text="置きたいマスを/押すと/黒を/置けます。/白を/はさめないマスは/押しても/黒を/置けません。"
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
              text={`「${undo}」を/押すと/最後に/黒を/置く前の/盤面に/戻ります。/続けて/押すと/さらに/前へ/戻れます。`}
              note="時間は/戻りません。"
            />
            <HowToPlayMenuOperations operations={menuOperations} />
          </HowToPlaySection>
          <HowToPlaySection title="どちらも置けないとき">
            <li>
              <HowToPlayRule
                headingLevel={4}
                text={`白が/残ったまま/黒も白も/置けなくなると/残った白に/印が/付きます。/「${undo}」を/押して/前の盤面に/戻ります。`}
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

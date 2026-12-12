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
import { howToPlayAvailabilityClassNames } from "@/components/how-to-play-availability";
import { playMenuOperationItems } from "@/components/play-menu-operations";
import { UndoButton } from "@/components/UndoButton";
import pictogramSvg from "@/games/light-up/assets/pictogram.svg?raw";
import { LIGHT_UP_DISPLAY_NAME } from "@/games/light-up/display-name";
import {
  LIGHT_UP_REMOVED_BULB_PENALTY,
  LIGHT_UP_SCORE_MAXIMUMS,
  LIGHT_UP_SPEED_ZERO_SCORE_RATIO,
} from "@/games/light-up/score";
import {
  type LightUpArrowKeyMove,
  lightUpArrowKeys,
  lightUpPlacementKeys,
} from "@/games/light-up/ui/board/keyboard-input";
import type { LightUpExampleRule } from "@/games/light-up/ui/LightUpHowToPlayDialog/example-board";
import {
  backwardCycleFigure,
  backwardCycleTouchBoard,
  clueExamples,
  conflictExamples,
  coverageExamples,
  cycleFigure,
  cycleTouchBoard,
  type LightUpHowToPlayBoard,
  lightingExample,
} from "@/games/light-up/ui/LightUpHowToPlayDialog/figure-boards";
import { GoalPlayback } from "@/games/light-up/ui/LightUpHowToPlayDialog/GoalPlayback";
import { lightUpExampleCellClassName } from "@/games/light-up/ui/LightUpHowToPlayDialog/HowToPlayFigure";
import { RemovalCountFlows } from "@/games/light-up/ui/LightUpHowToPlayDialog/RemovalCountFlows";
import { TouchableCycleExample } from "@/games/light-up/ui/LightUpHowToPlayDialog/TouchableCycleExample";
import { TouchableRuleExample } from "@/games/light-up/ui/LightUpHowToPlayDialog/TouchableRuleExample";
import { LIGHT_UP_REMOVED_BULB_LABEL } from "@/games/light-up/ui/score-vocabulary";
import {
  PLAY_OPERATION_LABELS,
  SCORE_ITEM_LABELS,
} from "@/games/play-vocabulary";

type LightUpHowToPlayDialogProps = {
  open: boolean;
  onClose: () => void;
  /** 遊び方を閉じてチュートリアルを開く。開いた画面が渡す。 */
  onOpenTutorial?: () => void;
};

const game = { name: LIGHT_UP_DISPLAY_NAME, pictogramSvg };

const { undo, restart } = PLAY_OPERATION_LABELS;

function ignoreFigurePress() {}

/** できる形とできない形の対を、本番の判定で判定する触れる例にして並べる。 */
function renderRule(
  text: string,
  rule: LightUpExampleRule,
  examples: readonly LightUpHowToPlayBoard[],
  note?: string,
) {
  return (
    <HowToPlayRule
      text={text}
      note={note}
      examples={examples.map((figure) => (
        <TouchableRuleExample
          key={figure.rows.join("/")}
          figure={figure}
          rule={rule}
        />
      ))}
    />
  );
}

// 何が残り何が0に戻るかは、本番の session に合わせる。盤面を戻すは経過時間と回数を引き継ぎ、
// リセットと別の問題は新しいプレイを始める。
const menuOperations: readonly HowToPlayMenuOperation[] = [
  {
    item: playMenuOperationItems.restart,
    text: "時間と/回数は/そのままで/何も置いていない/盤面に/戻します。",
  },
  {
    item: playMenuOperationItems.replay,
    text: "時間と/回数も/0に戻して/同じ問題を/最初から/やり直します。",
  },
  {
    item: playMenuOperationItems.startNewProblem,
    text: "同じレベルの/別の問題に/変えます。",
  },
];

const arrowKeyLabels = {
  ArrowUp: "↑",
  ArrowDown: "↓",
  ArrowLeft: "←",
  ArrowRight: "→",
} as const satisfies Record<LightUpArrowKeyMove["key"], string>;

/**
 * キーボードの表。盤面のキーは本番の盤面の入力と同じ定義から組む。
 * Tab と Enter・Space は、盤面のマスがボタンなので、ブラウザのボタンの操作そのもの。
 */
const keyboardKeys: readonly HowToPlayKey[] = [
  { keys: ["Tab"], description: "盤面まで/進みます。" },
  {
    keys: lightUpArrowKeys.map(({ key }) => arrowKeyLabels[key]),
    description: "マスを/選びます。",
  },
  {
    keys: ["Enter", "Space"],
    description: "選んだマスを/空白・電球・印の順に/変えます。",
  },
  {
    keys: lightUpPlacementKeys
      .filter(({ placement }) => placement === null)
      .map(({ key }) => key),
    description: "空白に/します。",
  },
];

/** 結果画面と同じ順に、評価の項目を満点と並べる。 */
const scoreItems = Object.entries(LIGHT_UP_SCORE_MAXIMUMS) as [
  keyof typeof LIGHT_UP_SCORE_MAXIMUMS,
  number,
][];

const scoreLeads = {
  // 何を数えて何点引くかは直後の行が言うので、引いていく元と下限だけを言う。
  accuracy: `${LIGHT_UP_SCORE_MAXIMUMS.accuracy}点から/引いていきます。/0点より/下には/なりません。`,
  speed: `問題ごとの/基準時間以内なら/満点です。/超えると/下がります。/基準時間の/${LIGHT_UP_SPEED_ZERO_SCORE_RATIO}倍で/0点です。`,
} as const satisfies Record<keyof typeof LIGHT_UP_SCORE_MAXIMUMS, string>;

/** 点ごとに、数えるものを結果画面の採点基準と同じ順に並べる。速さには基準時間の決まり方を置く。 */
function renderScoreRows(item: keyof typeof LIGHT_UP_SCORE_MAXIMUMS) {
  if (item === "speed") {
    // score.ts の基準時間は、照らす床のマスと、探し直す回数と、先を読む所の数で長くなる。
    return (
      <HowToPlayScoreRow
        measure="基準時間"
        text="床が/広い問題ほど/長くなります。/先を/読む所が/多い問題も/長くなります。"
      />
    );
  }
  return (
    <HowToPlayScoreRow
      measure={LIGHT_UP_REMOVED_BULB_LABEL}
      deduction={`1個 −${LIGHT_UP_REMOVED_BULB_PENALTY}点`}
      text={`ほかのマスを押した後で/電球が/消えると/1個と数えます。/「${undo}」や/「${restart}」で/消しても/数えます。`}
      figure={<RemovalCountFlows />}
    />
  );
}

/**
 * 遊び方。ルール・操作・採点のタブで、本番と同じ盤面の触れる例と話し言葉の一文を並べる。
 * 例は本番の盤面部品で描き、本番の判定と遷移で動き、ルールに反すると本番と同じ赤と ✕ が付く。
 */
export function LightUpHowToPlayDialog({
  open,
  onClose,
  onOpenTutorial,
}: LightUpHowToPlayDialogProps) {
  return (
    <HowToPlayOverlay
      open={open}
      game={game}
      description="床に/電球を/置いて/床を/全部/照らす/パズルです。"
      goal={<GoalPlayback />}
      onClose={onClose}
      onOpenTutorial={onOpenTutorial}
      rules={
        <div className={`contents ${lightUpExampleCellClassName}`}>
          <HowToPlayRule
            text="電球は/柱に/当たるまで/縦と横の/床を/照らします。"
            arrangement="stacked"
            examples={<TouchableRuleExample figure={lightingExample} />}
          />
          {renderRule(
            "電球は/ほかの電球に/照らされない/床に/置きます。",
            "conflict",
            conflictExamples,
          )}
          {renderRule(
            "数字の/柱には/上下左右に/接する/電球の数が/書かれています。",
            "clue",
            clueExamples,
            // 0 は最初からちょうどなので、薄くするのは 1 以上の数字だけ（盤面のマスと同じ）。
            "1以上の/数字は/ちょうどに/なると/薄く/なります。",
          )}
          {renderRule("床を/全部/照らします。", "coverage", coverageExamples)}
        </div>
      }
      operations={
        <div className={`contents ${lightUpExampleCellClassName}`}>
          <HowToPlaySection title="置き方">
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="床のマスを/押すたびに/空白・電球・印の順に/変わります。"
                note="印は/電球を/置かないと/決めた/床の/メモです。"
                arrangement="stacked"
                examples={
                  <TouchableCycleExample
                    cycle={cycleFigure}
                    figure={cycleTouchBoard}
                  />
                }
              />
            </li>
            <li className={howToPlayAvailabilityClassNames["fine-pointer"]}>
              <HowToPlayRule
                headingLevel={4}
                text="右クリックでは/逆の順に/変わります。"
                arrangement="stacked"
                examples={
                  <TouchableCycleExample
                    cycle={backwardCycleFigure}
                    figure={backwardCycleTouchBoard}
                  />
                }
              />
            </li>
          </HowToPlaySection>
          <HowToPlaySection title="やり直し">
            <HowToPlayOperationRow
              visual={
                // 本番の待ったのボタンそのままの、押しても何も起きない静止の図。
                <span aria-hidden="true" inert className="flex">
                  <UndoButton disabled={false} onUndo={ignoreFigurePress} />
                </span>
              }
              text={`「${undo}」で/1つ前の盤面に/戻します。`}
              // 本番の session では、待ったは経過時間を変えず、待ったの回数を数える。
              note={`時間は/そのままで/「${undo}」の回数が/増えます。`}
            />
            <HowToPlayMenuOperations operations={menuOperations} />
          </HowToPlaySection>
          <HowToPlaySection title="キーボード" availability="fine-pointer">
            <li>
              <HowToPlayKeyTable keys={keyboardKeys} />
            </li>
          </HowToPlaySection>
        </div>
      }
      scoring={scoreItems.map(([item, maximum]) => (
        <HowToPlaySection
          key={item}
          title={SCORE_ITEM_LABELS[item]}
          value={`${maximum}点`}
          lead={scoreLeads[item]}
        >
          {renderScoreRows(item)}
        </HowToPlaySection>
      ))}
    />
  );
}

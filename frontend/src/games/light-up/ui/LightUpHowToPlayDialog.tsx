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
import { howToPlayAvailabilityClassNames } from "@/components/how-to-play-availability";
import { playMenuOperationItems } from "@/components/play-menu-operations";
import { UndoButton } from "@/components/UndoButton";
import pictogramSvg from "@/games/light-up/assets/pictogram.svg?raw";
import { LIGHT_UP_DISPLAY_NAME } from "@/games/light-up/display-name";
import {
  LIGHT_UP_REMOVED_BULB_PENALTY,
  LIGHT_UP_RESTART_PENALTY,
  LIGHT_UP_SCORE_MAXIMUMS,
  LIGHT_UP_SPEED_ZERO_SCORE_RATIO,
  LIGHT_UP_UNDO_PENALTY,
} from "@/games/light-up/score";
import {
  type LightUpArrowKeyMove,
  lightUpArrowKeys,
  lightUpPlacementKeys,
} from "@/games/light-up/ui/board/keyboard-input";
import {
  backwardCycleFigures,
  clueFigures,
  coverageFigures,
  cycleFigures,
  lightingFigure,
} from "@/games/light-up/ui/LightUpHowToPlayDialog/figure-boards";
import { GoalPlayback } from "@/games/light-up/ui/LightUpHowToPlayDialog/GoalPlayback";
import { HowToPlayFigure } from "@/games/light-up/ui/LightUpHowToPlayDialog/HowToPlayFigure";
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

const { undo } = PLAY_OPERATION_LABELS;

function ignoreFigurePress() {}

// 何が残り何が0に戻るかは、本番の session に合わせる。盤面を戻すは経過時間と回数を引き継ぎ、
// リセットと別の問題は新しいプレイを始める。
const menuOperations: readonly HowToPlayMenuOperation[] = [
  {
    item: playMenuOperationItems.restart,
    text: `時間・${LIGHT_UP_REMOVED_BULB_LABEL}・/「${undo}」の回数は/そのままで/何も置いていない/盤面に/戻します。`,
  },
  {
    item: playMenuOperationItems.replay,
    text: `時間・${LIGHT_UP_REMOVED_BULB_LABEL}・/「${undo}」の回数も/0に戻して/同じ問題を/最初から/やり直します。`,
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

/** 押すたびに変わる順に、マスの姿を並べる。 */
function renderCycleExamples(
  figures: typeof cycleFigures | typeof backwardCycleFigures,
) {
  return figures.map(({ label, figure }) => (
    <HowToPlayExample
      key={label}
      figure={<HowToPlayFigure figure={figure} size="example" label={label} />}
      caption={label}
    />
  ));
}

/** 1回ごとに引く点。score.ts の減点と同じ値から出す。 */
function formatDeduction(penalty: number): string {
  return `1回 −${penalty}点`;
}

/** 点ごとに、数えるものを結果画面の採点基準と同じ順に並べる。速さには基準時間の決まり方を置く。 */
function renderScoreRows(item: keyof typeof LIGHT_UP_SCORE_MAXIMUMS) {
  if (item === "speed") {
    // score.ts の基準時間は、照らす白いマスの数で長くなる。
    return (
      <HowToPlayScoreRow
        measure="基準時間"
        text="床の/マスが/多い問題ほど/長くなります。"
      />
    );
  }
  return (
    <>
      <HowToPlayScoreRow
        measure={LIGHT_UP_REMOVED_BULB_LABEL}
        deduction={`1個 −${LIGHT_UP_REMOVED_BULB_PENALTY}点`}
        text="ほかのマスを押してから/戻って/電球を外すと/1個と数えます。/続けて押して/印へ進めるのは/数えません。"
      />
      <HowToPlayScoreRow
        measure={PLAY_OPERATION_LABELS.restart}
        deduction={formatDeduction(LIGHT_UP_RESTART_PENALTY)}
        text={`戻して消えた電球は/${LIGHT_UP_REMOVED_BULB_LABEL}に/数えません。`}
      />
      <HowToPlayScoreRow
        measure={undo}
        deduction={formatDeduction(LIGHT_UP_UNDO_PENALTY)}
        text={`取り消した操作は/${LIGHT_UP_REMOVED_BULB_LABEL}に/数えません。`}
      />
    </>
  );
}

/**
 * 遊び方。ルール・操作・採点のタブで、本番と同じ盤面の図と話し言葉の一文を並べる。
 * 図は本番の判定で照らされたマスと違反を求め、本番の盤面部品で描く。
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
      description="電球を/置いて/展示室の/床を/全部/照らす/パズルです。"
      goal={<GoalPlayback />}
      onClose={onClose}
      onOpenTutorial={onOpenTutorial}
      rules={
        <>
          <HowToPlayRule
            text="電球は/柱に/当たるまで/縦と横の/床を/照らします。"
            arrangement="stacked"
            examples={
              <HowToPlayExample
                figure={
                  <HowToPlayFigure
                    figure={lightingFigure}
                    size="example"
                    label="電球が縦と横を照らす図"
                  />
                }
              />
            }
          />
          <HowToPlayRule
            text="床を/全部/照らします。/電球どうしは/照らし合わせません。"
            examples={
              <>
                <HowToPlayExample
                  figure={
                    <HowToPlayFigure
                      figure={coverageFigures.solved}
                      size="example"
                      label="全部照らし、照らし合わない図"
                    />
                  }
                  caption="全部照らした"
                />
                <HowToPlayExample
                  figure={
                    <HowToPlayFigure
                      figure={coverageFigures.conflicting}
                      size="example"
                      label="電球どうしが照らし合う図"
                    />
                  }
                  caption="照らし合う電球が赤くなる"
                />
              </>
            }
          />
          <HowToPlayRule
            text="柱の/数字は/上下左右に/接する/電球の数です。"
            // 0 は最初からちょうどなので、薄くするのは 1 以上の数字だけ（盤面のマスと同じ）。
            note="1以上の/数字は/ちょうどで/薄く、/多すぎると/赤く/なります。"
            examples={
              <>
                <HowToPlayExample
                  figure={
                    <HowToPlayFigure
                      figure={clueFigures.exact}
                      size="example"
                      label="数字とちょうどの電球が接する図"
                    />
                  }
                  caption="ちょうど"
                />
                <HowToPlayExample
                  figure={
                    <HowToPlayFigure
                      figure={clueFigures.over}
                      size="example"
                      label="数字より多い電球が接する図"
                    />
                  }
                  caption="多すぎる"
                />
              </>
            }
          />
        </>
      }
      operations={
        <>
          <HowToPlaySection title="置き方">
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="床のマスを/押すたびに/空白・電球・印の順に/変わります。"
                note="印は/電球を/置かないと/決めた/マスの/メモです。"
                examples={renderCycleExamples(cycleFigures)}
              />
            </li>
            <li className={howToPlayAvailabilityClassNames["fine-pointer"]}>
              <HowToPlayRule
                headingLevel={4}
                text="右クリックでは/逆の順に/変わります。"
                examples={renderCycleExamples(backwardCycleFigures)}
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
              // 本番の session では、待ったは経過時間を変えず、外した電球の記録も操作の前に戻す。
              note={`時間は/そのままです。/取り消した操作は/${LIGHT_UP_REMOVED_BULB_LABEL}に/数えず/「${undo}」の回数が/増えます。`}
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
          {renderScoreRows(item)}
        </HowToPlaySection>
      ))}
    />
  );
}

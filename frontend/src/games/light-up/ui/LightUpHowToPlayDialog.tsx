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
import { LIGHT_UP_MARK_INPUT_LABEL } from "@/games/light-up/ui/input-labels";
import type { LightUpExampleRule } from "@/games/light-up/ui/LightUpHowToPlayDialog/example-board";
import {
  alternationFigure,
  clueExamples,
  conflictExamples,
  coverageExamples,
  type LightUpHowToPlayBoard,
  lightingExample,
  secondaryAlternationFigure,
} from "@/games/light-up/ui/LightUpHowToPlayDialog/figure-boards";
import { GoalPlayback } from "@/games/light-up/ui/LightUpHowToPlayDialog/GoalPlayback";
import { lightUpExampleCellClassName } from "@/games/light-up/ui/LightUpHowToPlayDialog/HowToPlayFigure";
import { RemovalCountFlows } from "@/games/light-up/ui/LightUpHowToPlayDialog/RemovalCountFlows";
import { TouchableAlternationExample } from "@/games/light-up/ui/LightUpHowToPlayDialog/TouchableAlternationExample";
import { TouchableMarkInputExample } from "@/games/light-up/ui/LightUpHowToPlayDialog/TouchableMarkInputExample";
import { TouchableRuleExample } from "@/games/light-up/ui/LightUpHowToPlayDialog/TouchableRuleExample";
import { lightUpGameIdentity } from "@/games/light-up/ui/light-up-game-identity";
import { LIGHT_UP_REMOVED_BULB_LABEL } from "@/games/light-up/ui/score-vocabulary";
import {
  PLAY_OPERATION_LABELS,
  SCORE_ITEM_LABELS,
} from "@/games/play-vocabulary";

type LightUpHowToPlayDialogProps = {
  open: boolean;
  onClose: () => void;
  onOpenTutorial?: () => void;
};

const { undo, restart } = PLAY_OPERATION_LABELS;

function ignoreFigurePress() {}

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

// 何が残り何が0に戻るかは、本番の session に合わせる。
const menuOperations: readonly HowToPlayMenuOperation[] = [
  {
    item: playMenuOperationItems.restart,
    text: `何も置いていない/盤面に/戻して/置いていたカメラを/外したカメラに/加えます。/時間と/「${undo}」の回数は/戻りません。`,
  },
  {
    item: playMenuOperationItems.replay,
    text: `同じ問題を/最初から/やり直します。/時間・/外したカメラ・/「${undo}」の回数は/0に/戻ります。`,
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
} as const satisfies Record<LightUpArrowKeyMove["key"], string>;

// Tab と Enter・Space は、盤面のマスがボタンなのでブラウザが受け、本番の盤面の入力の定義には無い。
const keyboardKeys: readonly HowToPlayKey[] = [
  { keys: ["Tab"], description: "盤面まで/進みます。" },
  {
    keys: lightUpArrowKeys.map(({ key }) => arrowKeyLabels[key]),
    description: "マスを/選びます。",
  },
  {
    keys: ["Enter", "Space"],
    description: `選んだマスに/カメラを/置きます。/もう一度/押すと/消えます。/「${LIGHT_UP_MARK_INPUT_LABEL}」が/オンの間は/置かない印を/付け外しします。`,
  },
  {
    keys: lightUpPlacementKeys
      .filter(({ placement }) => placement === null)
      .map(({ key }) => key),
    description: "選んだマスを/空白に/します。",
  },
];

const scoreItems = Object.entries(LIGHT_UP_SCORE_MAXIMUMS) as [
  keyof typeof LIGHT_UP_SCORE_MAXIMUMS,
  number,
][];

const scoreLeads = {
  // 何を数えて何点引くかは直後の行が言うので、引いていく元と下限だけを言う。
  accuracy: `${LIGHT_UP_SCORE_MAXIMUMS.accuracy}点から/外したカメラの分を/引きます。/0点より/下には/なりません。`,
  speed: `問題ごとの基準時間/以内なら/満点です。/超えると/下がります。/基準時間の${LIGHT_UP_SPEED_ZERO_SCORE_RATIO}倍で/0点です。`,
} as const satisfies Record<keyof typeof LIGHT_UP_SCORE_MAXIMUMS, string>;

function renderScoreRows(item: keyof typeof LIGHT_UP_SCORE_MAXIMUMS) {
  if (item === "speed") {
    // 探し直す・先を読む所の呼び名は、結果画面の採点基準の式に合わせる。
    return (
      <HowToPlayScoreRow
        measure="基準時間"
        text="床が/広い問題ほど/長くなります。/決められる所を/探し直す回数や/先を/読む所が/多い問題も/長くなります。"
      />
    );
  }
  return (
    <>
      <HowToPlayScoreRow
        measure={LIGHT_UP_REMOVED_BULB_LABEL}
        deduction={`1台 −${LIGHT_UP_REMOVED_BULB_PENALTY}点`}
        // 数え方は、本番の session に合わせる。
        text={`カメラを/置いて/ほかの床か/「${restart}」を/押した後に/そのカメラが/消えると/1台と/数えます。/置いてすぐ/同じ床を/押すか/「${undo}」で/消したカメラは/数えません。/消しても/ほかの床を/押す前に/カメラに/戻せば/数えません。`}
        figure={<RemovalCountFlows />}
      />
      <HowToPlayScoreRow
        measure={`「${undo}」・/「${restart}」`}
        text="使った回数では/点は下がりません。"
      />
    </>
  );
}

export function LightUpHowToPlayDialog({
  open,
  onClose,
  onOpenTutorial,
}: LightUpHowToPlayDialogProps) {
  return (
    <HowToPlayOverlay
      open={open}
      game={lightUpGameIdentity}
      description="カメラを/置いて/床を/全部/映す/パズルです。"
      goal={<GoalPlayback />}
      onClose={onClose}
      onOpenTutorial={onOpenTutorial}
      rules={
        <div className={`space-y-12 ${lightUpExampleCellClassName}`}>
          <HowToPlayRule
            text="カメラは/上下左右の床を/壁か/盤面の端まで/映します。"
            arrangement="stacked"
            examples={<TouchableRuleExample figure={lightingExample} />}
          />
          {renderRule(
            "カメラどうしが/映り合わないように/置きます。",
            "conflict",
            conflictExamples,
          )}
          {renderRule(
            "数字の壁には/上下左右の隣に/置く/カメラの数が/書かれています。",
            "clue",
            clueExamples,
            // 0 は最初からちょうどなので、薄くするのは 1 以上の数字だけ（盤面のマスと同じ）。
            "0以外の数字は/隣のカメラの数が/数字どおりに/なると/薄く/なります。",
          )}
          {renderRule("床を/全部/映します。", "coverage", coverageExamples)}
        </div>
      }
      operations={
        <div className={`space-y-16 ${lightUpExampleCellClassName}`}>
          <HowToPlaySection title="置き方">
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="床のマスを/押すと/カメラを/置けます。/もう一度/押すと/消えます。"
                arrangement="stacked"
                examples={
                  <TouchableAlternationExample
                    alternation={alternationFigure}
                  />
                }
              />
            </li>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text={`カメラを/置かない床には/置かない印を/付けておけます。/盤面の下の/×の/ボタンで/「${LIGHT_UP_MARK_INPUT_LABEL}」を/オンにして/床のマスを/押します。`}
                note="付けた印は/オンでも/オフでも/押すと/消えます。/オンの間に/カメラを/押すと/置かない印に/変わります。/置かない印を/付けなくても/完成できます。"
                arrangement="stacked"
                examples={<TouchableMarkInputExample />}
              />
            </li>
            <li className={howToPlayAvailabilityClassNames["fine-pointer"]}>
              <HowToPlayRule
                headingLevel={4}
                text="床のマスを/右クリックすると/置かない印を/付けられます。/置かない印や/カメラの所では/消えます。"
                note={`「${LIGHT_UP_MARK_INPUT_LABEL}」が/オンの間は/右クリックでも/置かない印を/付け外しします。`}
                arrangement="stacked"
                examples={
                  <TouchableAlternationExample
                    alternation={secondaryAlternationFigure}
                  />
                }
              />
            </li>
          </HowToPlaySection>
          <HowToPlaySection title="やり直し">
            <HowToPlayOperationRow
              visual={
                <span aria-hidden="true" inert className="flex">
                  <UndoButton disabled={false} onUndo={ignoreFigurePress} />
                </span>
              }
              text={`「${undo}」で/1つ前の盤面に/戻します。`}
              note={`時間は/戻らず/「${undo}」の回数が/1回/増えます。`}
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

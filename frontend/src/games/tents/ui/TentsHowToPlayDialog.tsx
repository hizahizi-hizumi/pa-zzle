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
  PLAY_OPERATION_LABELS,
  SCORE_ITEM_LABELS,
} from "@/games/play-vocabulary";
import {
  TENTS_ALREADY_PITCHED_REMOVED_TENT_PENALTY,
  TENTS_REMOVED_TENT_PENALTY,
  TENTS_SCORE_MAXIMUMS,
  TENTS_SPEED_ZERO_SCORE_RATIO,
} from "@/games/tents/score";
import {
  type TentsArrowKeyMove,
  tentsArrowKeys,
  tentsPlacementKeys,
} from "@/games/tents/ui/board/keyboard-input";
import { TENTS_GRASS_INPUT_LABEL } from "@/games/tents/ui/input-labels";
import {
  TENTS_ALREADY_PITCHED_REMOVED_TENT_PHRASES,
  TENTS_REMOVED_TENT_LABEL,
} from "@/games/tents/ui/score-vocabulary";
import {
  blockedTreeExample,
  countExamples,
  pairExamples,
  primaryAlternationFigure,
  secondaryAlternationFigure,
  sharedTentExamples,
  spacingExamples,
  type TentsRuleExample,
  unpairedTreeExample,
} from "@/games/tents/ui/TentsHowToPlayDialog/figure-boards";
import { GoalPlayback } from "@/games/tents/ui/TentsHowToPlayDialog/GoalPlayback";
import { RemovalCountFlows } from "@/games/tents/ui/TentsHowToPlayDialog/RemovalCountFlows";
import { TouchableAlternationExample } from "@/games/tents/ui/TentsHowToPlayDialog/TouchableAlternationExample";
import { TouchableGrassInputExample } from "@/games/tents/ui/TentsHowToPlayDialog/TouchableGrassInputExample";
import { TouchableRuleExample } from "@/games/tents/ui/TentsHowToPlayDialog/TouchableRuleExample";
import { TouchableSweepExample } from "@/games/tents/ui/TentsHowToPlayDialog/TouchableSweepExample";
import { tentsGameIdentity } from "@/games/tents/ui/tents-game-identity";

type TentsHowToPlayDialogProps = {
  open: boolean;
  onClose: () => void;
  onOpenTutorial?: () => void;
};

const { undo, restart } = PLAY_OPERATION_LABELS;

function ignoreFigurePress() {}

function renderExamples(examples: readonly TentsRuleExample[]) {
  return examples.map((example) => (
    <TouchableRuleExample key={example.rows.join("/")} example={example} />
  ));
}

// 何が残り何が0に戻るかは、本番の session に合わせる。
const menuOperations: readonly HowToPlayMenuOperation[] = [
  {
    item: playMenuOperationItems.restart,
    text: `テントも/張らない印も/無い/最初の盤面に/戻します。/「${undo}」を/押しても/元には/戻りません。/時間と/「${undo}」の回数は/そのままで/消えたテントは/${TENTS_REMOVED_TENT_LABEL}に/数えます。`,
  },
  {
    item: playMenuOperationItems.replay,
    text: `同じ問題を/最初から/やり直します。/時間・/${TENTS_REMOVED_TENT_LABEL}の数・/「${undo}」の回数が/すべて/0に/戻ります。`,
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
} as const satisfies Record<TentsArrowKeyMove["key"], string>;

// Tab と Enter・Space は、盤面のマスがボタンなのでブラウザが受け、本番の盤面の入力の定義には無い。
const keyboardKeys: readonly HowToPlayKey[] = [
  { keys: ["Tab"], description: "盤面まで/進みます。" },
  {
    keys: tentsArrowKeys.map(({ key }) => arrowKeyLabels[key]),
    description: "マスを/選びます。",
  },
  {
    keys: ["Enter", "Space"],
    description: `選んだマスに/テントを/張れます。/もう一度/押すと/外れます。/「${TENTS_GRASS_INPUT_LABEL}」が/オンの間は/張らない印を/付け外しします。`,
  },
  {
    keys: tentsPlacementKeys
      .filter(({ placement }) => placement === null)
      .map(({ key }) => key),
    description: "選んだマスを/空き地に/します。",
  },
];

const scoreItems = Object.entries(TENTS_SCORE_MAXIMUMS) as [
  keyof typeof TENTS_SCORE_MAXIMUMS,
  number,
][];

const scoreLeads = {
  accuracy: `${TENTS_SCORE_MAXIMUMS.accuracy}点から/${TENTS_REMOVED_TENT_LABEL}の分を/引きます。/0点より/下には/なりません。`,
  speed: `問題ごとの基準時間/以内なら/満点です。/超えると/下がります。/基準時間の${TENTS_SPEED_ZERO_SCORE_RATIO}倍で/0点です。`,
} as const satisfies Record<keyof typeof TENTS_SCORE_MAXIMUMS, string>;

function renderScoreRows(item: keyof typeof TENTS_SCORE_MAXIMUMS) {
  if (item === "speed") {
    return (
      <HowToPlayScoreRow
        measure="基準時間"
        text="木が/多い問題ほど/長くなります。/張る所を/探し直したり/じっくり/考えたりする/問題も/長くなります。"
      />
    );
  }
  return (
    <>
      <HowToPlayScoreRow
        measure={TENTS_REMOVED_TENT_LABEL}
        deduction={`1個 −${TENTS_REMOVED_TENT_PENALTY}点`}
        text={`テントを/張って/ほかのマスを/触った後に/外すと/数えます。/触る前に/外せば/数えません。/「${undo}」で/消しても/同じです。/「${restart}」では/触る前の/テントも/数えます。`}
        figure={<RemovalCountFlows />}
      />
      <HowToPlayScoreRow
        measure={TENTS_ALREADY_PITCHED_REMOVED_TENT_PHRASES}
        deduction={`1個 −${TENTS_ALREADY_PITCHED_REMOVED_TENT_PENALTY}点`}
        text={`1個/外して/${TENTS_REMOVED_TENT_PENALTY}点を/引いた時に/もう/張ってあった/テントは/後から/外しても/${TENTS_ALREADY_PITCHED_REMOVED_TENT_PENALTY}点だけ/引きます。`}
      />
      <HowToPlayScoreRow
        measure={`「${undo}」・/「${restart}」`}
        text="何回/使っても/それだけでは/点は/下がりません。/使った回数は/結果の画面の/「採点内訳」で/見られます。"
      />
    </>
  );
}

export function TentsHowToPlayDialog({
  open,
  onClose,
  onOpenTutorial,
}: TentsHowToPlayDialogProps) {
  return (
    <HowToPlayOverlay
      open={open}
      game={tentsGameIdentity}
      description="木1本につき/1つずつ/テントを張る/パズルです。/全部の木に/テントを/張って/赤い所が/無ければ/完成です。/空き地は/残っていても/かまいません。"
      goal={<GoalPlayback />}
      onClose={onClose}
      onOpenTutorial={onOpenTutorial}
      rules={
        <>
          <HowToPlayRule
            text="どの木にも/上下左右の/どこかに/テントを/1つ/張ります。"
            note="木1本と/テント1つで/1組に/なります。/1本の木に/張れる/テントは/1つだけです。"
            examples={renderExamples(pairExamples)}
          />
          <HowToPlayRule
            text="テントの隣に/木が/2本/あっても/組に/なるのは/どちらか/1本だけです。"
            examples={renderExamples(sharedTentExamples)}
          />
          <HowToPlayRule
            text="テントどうしは/縦・横・斜めとも/1マス以上/離します。"
            examples={renderExamples(spacingExamples)}
          />
          <HowToPlayRule
            text="どの行にも/列にも/外の数字と/同じ数の/テントを/張ります。"
            examples={renderExamples(countExamples)}
          />
          <HowToPlayRule
            text="木と/同じ数の/テントを/張っても/まだ/テントが/足りない木は/赤く/なります。"
            examples={<TouchableRuleExample example={unpairedTreeExample} />}
          />
          <HowToPlayRule
            text="上下左右が/張らない印・木・盤面の端で/ふさがった木は/赤く/なります。"
            note="張らない印は/テントを/張らないマスに/付ける/目印です。"
            examples={<TouchableRuleExample example={blockedTreeExample} />}
          />
        </>
      }
      operations={
        <>
          <HowToPlaySection title="張り方">
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="空き地を/押すと/テントを/張れます。/もう一度/押すと/外れます。"
                examples={
                  <TouchableAlternationExample
                    figure={primaryAlternationFigure}
                  />
                }
              />
            </li>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text={`テントを/張らないマスには/張らない印を/付けておけます。/盤面の下の/点の/ボタンで/「${TENTS_GRASS_INPUT_LABEL}」を/オンにして/空き地を/押します。`}
                note="付けた印は/オンの間も/オフの間も/押すと/消えます。/オンの間に/テントを/押すと/張らない印に/変わります。/張らない印を/付けなくても/完成できます。"
                examples={<TouchableGrassInputExample />}
              />
            </li>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="マスを/なぞると/通った空き地に/張らない印が/付きます。"
                note={`「${TENTS_GRASS_INPUT_LABEL}」が/オフの間も/付きます。/途中で/曲がっても/印は/最初の向きに/まっすぐ/付きます。/なぞったまま/来た方へ/戻ると/戻った分の印は/消えます。`}
                examples={<TouchableSweepExample />}
              />
            </li>
            <li className={howToPlayAvailabilityClassNames["fine-pointer"]}>
              <HowToPlayRule
                headingLevel={4}
                text="空き地を/右クリックすると/張らない印を/付けられます。/テントや/張らない印を/右クリックすると/空き地に/戻ります。"
                note={`「${TENTS_GRASS_INPUT_LABEL}」が/オンの間は/右クリックでも/張らない印を/付け外しします。`}
                examples={
                  <TouchableAlternationExample
                    figure={secondaryAlternationFigure}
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
              text={`「${undo}」を/押すと/1手前の盤面に/戻ります。`}
              note="同じマスを/続けて押した分や/1回で/なぞった分は/それぞれ/1手と/数えます。/時間は/戻りません。"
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

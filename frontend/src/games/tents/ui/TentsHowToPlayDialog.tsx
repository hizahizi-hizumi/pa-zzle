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
import pictogramSvg from "@/games/tents/assets/pictogram.svg?raw";
import { TENTS_DISPLAY_NAME } from "@/games/tents/display-name";
import {
  TENTS_CHAINED_REMOVED_TENT_PENALTY,
  TENTS_REMOVED_TENT_PENALTY,
  TENTS_SCORE_MAXIMUMS,
  TENTS_SPEED_ZERO_SCORE_RATIO,
} from "@/games/tents/score";
import {
  type TentsArrowKeyMove,
  tentsArrowKeys,
  tentsPlacementKeys,
} from "@/games/tents/ui/board/keyboard-input";
import { TENTS_REMOVED_TENT_LABEL } from "@/games/tents/ui/score-vocabulary";
import {
  backwardCycleFigure,
  countExamples,
  forwardCycleFigure,
  pairExamples,
  redTreeExamples,
  sharedTentExamples,
  spacingExamples,
  type TentsRuleExample,
} from "@/games/tents/ui/TentsHowToPlayDialog/figure-boards";
import { GoalPlayback } from "@/games/tents/ui/TentsHowToPlayDialog/GoalPlayback";
import { RemovalCountFlows } from "@/games/tents/ui/TentsHowToPlayDialog/RemovalCountFlows";
import { TouchableCycleExample } from "@/games/tents/ui/TentsHowToPlayDialog/TouchableCycleExample";
import { TouchableRuleExample } from "@/games/tents/ui/TentsHowToPlayDialog/TouchableRuleExample";
import { TouchableSweepExample } from "@/games/tents/ui/TentsHowToPlayDialog/TouchableSweepExample";

type TentsHowToPlayDialogProps = {
  open: boolean;
  onClose: () => void;
  onOpenTutorial?: () => void;
};

const game = { name: TENTS_DISPLAY_NAME, pictogramSvg };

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
    text: `何も/置いていない/盤面に/戻します。/時間と/「${undo}」の回数は/そのままです。/張っていたテントは/${TENTS_REMOVED_TENT_LABEL}に/数えます。`,
  },
  {
    item: playMenuOperationItems.replay,
    text: `同じ問題を/最初から/やり直します。/時間・${TENTS_REMOVED_TENT_LABEL}・/「${undo}」の回数も/0に/戻ります。`,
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
    description: "選んだマスを/テント・草・空き地の順に/変えます。",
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
        text="木と/立ち止まって/読む所が/多い問題ほど/長くなります。"
      />
    );
  }
  return (
    <>
      <HowToPlayScoreRow
        measure={TENTS_REMOVED_TENT_LABEL}
        deduction={`1個 −${TENTS_REMOVED_TENT_PENALTY}点`}
        text={`張った直後と/外した直後に/続けて押すか/「${undo}」で/戻した分は/数えません。/その後は/「${undo}」や/「${restart}」で/消えても/数えます。`}
        figure={<RemovalCountFlows />}
      />
      <HowToPlayScoreRow
        measure="続けて/外した/2個目から"
        deduction={`1個 −${TENTS_CHAINED_REMOVED_TENT_PENALTY}点`}
        text="間に/新しいテントを/張らずに/外した分です。"
      />
      <HowToPlayScoreRow
        measure={`「${undo}」・/「${restart}」`}
        text="使った回数では/点は/下がりません。"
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
      game={game}
      description="木1本につき/1つずつ/テントを張る/パズルです。"
      goal={<GoalPlayback />}
      onClose={onClose}
      onOpenTutorial={onOpenTutorial}
      rules={
        <>
          <HowToPlayRule
            text="どの木にも/上下左右の/どこかに/テントを/1つ/張ります。"
            note="木1本と/テント1つを/1組に/します。"
            examples={renderExamples(pairExamples)}
          />
          <HowToPlayRule
            text="テントが/2本の木の隣に/あるときは/どちらか1本とだけ/組に/します。"
            examples={renderExamples(sharedTentExamples)}
          />
          <HowToPlayRule
            text="テントどうしは/縦・横・斜めとも/1マス以上/離します。"
            examples={renderExamples(spacingExamples)}
          />
          <HowToPlayRule
            text="どの行と列にも/外の数字と/同じ数の/テントを/張ります。"
            // 0 は最初からちょうどなので、解いている間に薄くするのは 1 以上の数字だけ（盤面の数字と同じ）。
            note="0以外の数字は/数が/そろうと/薄く/なります。"
            examples={renderExamples(countExamples)}
          />
          <HowToPlayRule
            text="テントを/張る所が/無い木は/赤く/なります。"
            note="テントを/木の数だけ/張っても/テントが/足りない木も/赤く/なります。"
            examples={renderExamples(redTreeExamples)}
          />
        </>
      }
      operations={
        <>
          <HowToPlaySection title="張り方">
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="空き地を/押すたびに/テント・草・空き地の順に/変わります。"
                note="テントを/張らないと/決めたマスに/草を/生やします。"
                examples={<TouchableCycleExample figure={forwardCycleFigure} />}
              />
            </li>
            <li className={howToPlayAvailabilityClassNames["fine-pointer"]}>
              <HowToPlayRule
                headingLevel={4}
                text="右クリックでは/逆の順に/変わります。"
                examples={
                  <TouchableCycleExample figure={backwardCycleFigure} />
                }
              />
            </li>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="空き地から/なぞると/通った空き地が/草に/なります。"
                note="最初に/動いた向きの/行か列を/まっすぐ/進みます。"
                examples={<TouchableSweepExample />}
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
              text={`「${undo}」で/1手前の盤面に/戻します。`}
              note="同じマスを/続けて押した分や/1回で/なぞった分は/まとめて/1手です。/時間は/戻りません。/使った回数は/結果の画面の/採点内訳に/出ます。"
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

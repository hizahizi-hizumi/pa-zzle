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
import { getPlaySceneAttributes } from "@/components/play-scene";
import { UndoButton } from "@/components/UndoButton";
import {
  MEMO_INPUT_LABEL,
  PLAY_OPERATION_LABELS,
  SCORE_ITEM_LABELS,
} from "@/games/play-vocabulary";
import { SKYSCRAPERS_DISPLAY_NAME } from "@/games/skyscrapers/display-name";
import { skyscrapersBoardSizes } from "@/games/skyscrapers/problem/problem";
import {
  SKYSCRAPERS_RETRACTION_PENALTY,
  SKYSCRAPERS_SCORE_MAXIMUMS,
  SKYSCRAPERS_SPEED_ZERO_SCORE_RATIO,
} from "@/games/skyscrapers/score";
import {
  SKYSCRAPERS_MEMO_KEY,
  type SkyscrapersArrowKeyMove,
  skyscrapersArrowKeys,
  skyscrapersClearKeys,
} from "@/games/skyscrapers/ui/board/keyboard-input";
import {
  buildOperationExample,
  heightsRuleExample,
  hiddenMemoOperationExample,
  matchRuleExample,
  memoOperationExample,
  rebuildOperationExample,
  viewOperationExample,
  viewRuleExample,
} from "@/games/skyscrapers/ui/SkyscrapersHowToPlayDialog/figure-boards";
import { GoalPlayback } from "@/games/skyscrapers/ui/SkyscrapersHowToPlayDialog/GoalPlayback";
import { RetractionFlows } from "@/games/skyscrapers/ui/SkyscrapersHowToPlayDialog/RetractionFlows";
import { TouchableExample } from "@/games/skyscrapers/ui/SkyscrapersHowToPlayDialog/TouchableExample";
import {
  SKYSCRAPERS_RETRACTION_LABEL,
  SKYSCRAPERS_RETRACTION_UNIT,
} from "@/games/skyscrapers/ui/score-vocabulary";
import { skyscrapersGroundDesign } from "@/games/skyscrapers/ui/skyscrapers-ground-design";
import { skyscrapersPictogram } from "@/games/skyscrapers/ui/skyscrapers-pictogram";

type SkyscrapersHowToPlayDialogProps = {
  open: boolean;
  onClose: () => void;
  onOpenTutorial?: () => void;
};

const game = {
  name: SKYSCRAPERS_DISPLAY_NAME,
  pictogram: skyscrapersPictogram,
};

const { undo, restart } = PLAY_OPERATION_LABELS;

function ignoreFigurePress() {}

const menuOperations: readonly HowToPlayMenuOperation[] = [
  {
    item: playMenuOperationItems.restart,
    text: `ビルも/メモも/全部消して/何も無い街に/戻します。/消したビルと/メモは/「${undo}」でも/戻せません。/時間と/${SKYSCRAPERS_RETRACTION_LABEL}の回数は/0に/なりません。`,
  },
  {
    item: playMenuOperationItems.replay,
    text: `時間と/${SKYSCRAPERS_RETRACTION_LABEL}の回数も/0に戻して/同じ問題を/最初から/やり直します。`,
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
} as const satisfies Record<SkyscrapersArrowKeyMove["key"], string>;

const keyboardKeys: readonly HowToPlayKey[] = [
  {
    keys: skyscrapersArrowKeys.map(({ key }) => arrowKeyLabels[key]),
    description: "マスを/選びます。",
  },
  {
    keys: [`1〜${Math.max(...skyscrapersBoardSizes)}`],
    description:
      "押した数字の高さで/ビルを/建てます。/メモに/切り替えている間は/メモを/書きます。",
  },
  {
    keys: skyscrapersClearKeys,
    description: "選んだマスのビルか/メモを/消します。",
  },
  {
    keys: [SKYSCRAPERS_MEMO_KEY.toUpperCase()],
    description: `「${MEMO_INPUT_LABEL}」のボタンと/同じです。/メモと/ビルを/切り替えます。`,
  },
];

const scoreItems = Object.entries(SKYSCRAPERS_SCORE_MAXIMUMS) as [
  keyof typeof SKYSCRAPERS_SCORE_MAXIMUMS,
  number,
][];

const scoreLeads = {
  speed: `問題ごとの基準時間/以内なら/満点です。/超えるほど/下がって/基準時間の${SKYSCRAPERS_SPEED_ZERO_SCORE_RATIO}倍で/0点に/なります。`,
  accuracy: `${SKYSCRAPERS_RETRACTION_LABEL}のたびに/${SKYSCRAPERS_SCORE_MAXIMUMS.accuracy}点から/引きます。/0点より下には/なりません。`,
} as const satisfies Record<keyof typeof SKYSCRAPERS_SCORE_MAXIMUMS, string>;

function renderScoreRows(item: keyof typeof SKYSCRAPERS_SCORE_MAXIMUMS) {
  return item === "speed" ? (
    <HowToPlayScoreRow
      measure="基準時間"
      text="建てるビルが/多い問題ほど/長くなります。/行や列の並べ方を/何通りも/比べて/決める所が/多い問題も/長くなります。"
    />
  ) : (
    <HowToPlayScoreRow
      measure={SKYSCRAPERS_RETRACTION_LABEL}
      deduction={`1${SKYSCRAPERS_RETRACTION_UNIT} −${SKYSCRAPERS_RETRACTION_PENALTY}点`}
      text={`ビルを/建てて/ほかのマスを/選んだ後で/そのビルを/消すか/建て替えると/1回と/数えます。/「${undo}」や/「${restart}」で/消したときも/同じように/数えます。`}
      figure={<RetractionFlows />}
    />
  );
}

export function SkyscrapersHowToPlayDialog({
  open,
  onClose,
  onOpenTutorial,
}: SkyscrapersHowToPlayDialogProps) {
  return (
    <HowToPlayOverlay
      open={open}
      game={game}
      groundDesign={skyscrapersGroundDesign}
      description="すべての空き地に/ビルを/建てて/街の外から/見えるビルの数を/外の数字に/合わせる/パズルです。"
      goal={<GoalPlayback />}
      onClose={onClose}
      onOpenTutorial={onOpenTutorial}
      rules={
        <>
          <HowToPlayRule
            text="外の数字の所から/数字と/同じ数のビルが/見えるように/建てます。"
            note="高いビルの後ろの/低いビルは/隠れて/見えません。/数字の無い所からは/何棟/見えても/かまいません。"
            arrangement="stacked"
            examples={
              <TouchableExample example={viewRuleExample} rule="view" />
            }
          />
          <HowToPlayRule
            text="どの行も/どの列も/ビルの高さが/全部違うように/建てます。"
            note="4×4の街では/1から4までの高さを/使います。/7×7の街では/1から7までです。/1つの行や列に/同じ高さのビルが/2棟あると/どちらも/赤くなります。"
            arrangement="stacked"
            examples={
              <TouchableExample example={heightsRuleExample} rule="heights" />
            }
          />
          <HowToPlayRule
            text="行や列に/ビルが/全部建つと/外の数字の色が/変わります。/見えるビルの数と/合えば/薄くなります。/合わなければ/赤くなります。"
            note="空き地が/残っている間は/色は/変わりません。/その行や列に/同じ高さのビルが/ある間は/数が/合っていても/薄くなりません。"
            arrangement="stacked"
            examples={
              <TouchableExample example={matchRuleExample} rule="view" />
            }
          />
        </>
      }
      operations={
        <>
          <HowToPlaySection title="建て方">
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="空き地を/押して/選んで/高さのボタンを/押すと/その高さのビルが/建ちます。"
                arrangement="stacked"
                examples={<TouchableExample example={buildOperationExample} />}
              />
            </li>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="建てたビルを/選んで/別の高さを/押すと/建て替えられます。/今と/同じ高さを/押すと/ビルが/消えます。"
                arrangement="stacked"
                examples={
                  <TouchableExample example={rebuildOperationExample} />
                }
              />
            </li>
          </HowToPlaySection>
          <HowToPlaySection title="見えるビルを確かめる">
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="外の数字を/押すと/今そこから/見えるビルが/光ります。/同じ数字を/もう一度/押すと/光が/消えます。"
                note="その数字の行や列から/外れたマスを/選んだときも/光が/消えます。/空き地は/ビルを/隠さないので/後ろのビルも/光ります。"
                arrangement="stacked"
                examples={<TouchableExample example={viewOperationExample} />}
              />
            </li>
          </HowToPlaySection>
          <HowToPlaySection title="メモ">
            <li>
              <HowToPlayRule
                headingLevel={4}
                text={`「${MEMO_INPUT_LABEL}」のボタンを/押して/メモに/切り替えます。/空き地を/選んで/高さを/押すと/建てる高さの候補を/メモに/書けます。`}
                note={`同じ高さを/もう一度/押すと/その高さだけ/消えます。/「${MEMO_INPUT_LABEL}」のボタンを/もう一度/押すと/また/ビルを/建てられます。`}
                arrangement="stacked"
                examples={<TouchableExample example={memoOperationExample} />}
              />
            </li>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="メモのある空き地に/ビルを/建てると/メモが/隠れます。/そのビルを/消すと/また/出てきます。"
                arrangement="stacked"
                examples={
                  <TouchableExample example={hiddenMemoOperationExample} />
                }
              />
            </li>
          </HowToPlaySection>
          <HowToPlaySection title="やり直し">
            <HowToPlayOperationRow
              visual={
                <span
                  {...getPlaySceneAttributes(skyscrapersGroundDesign)}
                  aria-hidden="true"
                  inert
                  className="flex"
                >
                  <UndoButton disabled={false} onUndo={ignoreFigurePress} />
                </span>
              }
              text={`「${undo}」を/押すと/ビルも/メモも/1つ前に/戻せます。/戻したマスは/選んだ状態に/なります。`}
              note={`時間と/${SKYSCRAPERS_RETRACTION_LABEL}の回数は/戻りません。`}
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

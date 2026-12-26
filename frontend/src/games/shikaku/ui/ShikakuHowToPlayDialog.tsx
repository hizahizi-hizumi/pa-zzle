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
  PLAY_OPERATION_LABELS,
  SCORE_ITEM_LABELS,
} from "@/games/play-vocabulary";
import pictogramSvg from "@/games/shikaku/assets/pictogram.svg?raw";
import { SHIKAKU_DISPLAY_NAME } from "@/games/shikaku/display-name";
import {
  calculateShikakuAccuracyScore,
  SHIKAKU_SCORE_MAXIMUMS,
  SHIKAKU_SPEED_ZERO_SCORE_RATIO,
} from "@/games/shikaku/score";
import {
  SHIKAKU_CANCEL_KEY,
  type ShikakuArrowKeyMove,
  shikakuArrowKeys,
  shikakuRemoveKeys,
} from "@/games/shikaku/ui/board/keyboard-input";
import { ShikakuCountTag } from "@/games/shikaku/ui/board/ShikakuCountTag";
import {
  countShikakuExampleTracedCells,
  type ShikakuExampleRule,
} from "@/games/shikaku/ui/ShikakuHowToPlayDialog/example-board";
import {
  areaExamples,
  cancelExample,
  coverExamples,
  drawExample,
  placementExamples,
  redrawExample,
  removeExample,
  type ShikakuHowToPlayExample,
  type ShikakuHowToPlayExamplePair,
  singleClueExamples,
} from "@/games/shikaku/ui/ShikakuHowToPlayDialog/figure-boards";
import { GoalPlayback } from "@/games/shikaku/ui/ShikakuHowToPlayDialog/GoalPlayback";
import { MisplacedCountFlows } from "@/games/shikaku/ui/ShikakuHowToPlayDialog/MisplacedCountFlows";
import { TouchableExample } from "@/games/shikaku/ui/ShikakuHowToPlayDialog/TouchableExample";
import { SHIKAKU_MISPLACED_RECTANGLE_LABEL } from "@/games/shikaku/ui/score-vocabulary";
import { shikakuGroundDesign } from "@/games/shikaku/ui/shikaku-ground-design";

const playScene = getPlaySceneAttributes(shikakuGroundDesign);

type ShikakuHowToPlayDialogProps = {
  open: boolean;
  onClose: () => void;
  onOpenTutorial?: () => void;
};

const game = { name: SHIKAKU_DISPLAY_NAME, pictogramSvg };

const { undo, restart } = PLAY_OPERATION_LABELS;
const misplaced = SHIKAKU_MISPLACED_RECTANGLE_LABEL;

type RuleProps = {
  text: string;
  note: string;
  rule: ShikakuExampleRule;
  examples: ShikakuHowToPlayExamplePair;
};

function renderRule({ text, note, rule, examples }: RuleProps) {
  return (
    <HowToPlayRule
      text={text}
      note={note}
      examples={examples.map((example) => (
        <TouchableExample
          key={JSON.stringify(example.drawn)}
          example={example}
          rule={rule}
        />
      ))}
    />
  );
}

function renderOperation(
  text: string,
  example: ShikakuHowToPlayExample,
  note?: string,
) {
  return (
    <li>
      <HowToPlayRule
        headingLevel={4}
        text={text}
        note={note}
        arrangement="stacked"
        examples={<TouchableExample example={example} />}
      />
    </li>
  );
}

/** 引く例の手がかりどおりになぞったときに、札に出る数。 */
const drawExampleCellCount = countShikakuExampleTracedCells(drawExample);

function ignoreFigurePress() {}

// 何が残り何が0に戻るかは、本番の session に合わせる。
const menuOperations: readonly HowToPlayMenuOperation[] = [
  {
    item: playMenuOperationItems.restart,
    text: `四角を/全部/消します。/時間と/採点に使う/${misplaced}の数は/戻りません。`,
  },
  {
    item: playMenuOperationItems.replay,
    text: `同じ問題を/最初から/やり直します。/時間も/${misplaced}の数も/0に/戻ります。`,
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
} as const satisfies Record<ShikakuArrowKeyMove["key"], string>;

const cancelKeyLabels = { [SHIKAKU_CANCEL_KEY]: "Esc" } as const;

// Tab と Enter・Space は、盤面のマスがボタンなのでブラウザが受け、本番の盤面の入力の定義には無い。
const keyboardKeys: readonly HowToPlayKey[] = [
  { keys: ["Tab"], description: "盤面のマスに/移ります。" },
  {
    keys: shikakuArrowKeys.map(({ key }) => arrowKeyLabels[key]),
    description: "マスを/選びます。",
  },
  {
    keys: ["Enter", "Space"],
    description:
      "選んだマスから/引き始めます。/反対の角のマスを/選んで/もう1回/押すと/四角が/引けます。",
  },
  {
    keys: [cancelKeyLabels[SHIKAKU_CANCEL_KEY]],
    description: "引くのを/やめます。",
  },
  {
    keys: shikakuRemoveKeys,
    description: "選んだマスが/入っている四角を/消します。",
  },
];

const scoreItems = Object.entries(SHIKAKU_SCORE_MAXIMUMS) as [
  keyof typeof SHIKAKU_SCORE_MAXIMUMS,
  number,
][];

const exampleClueCount = 10;

/** 初めの数回ほど大きく下がることが、点の並びから分かる回数を選ぶ。 */
const accuracyExamples = [1, 3, 10]
  .map(
    (count) =>
      `${count}回で${calculateShikakuAccuracyScore(count, exampleClueCount)}点`,
  )
  .join("・/");

const scoreLeads = {
  accuracy: `${misplaced}が/無ければ/満点です。/四角が${exampleClueCount}個の問題なら/${misplaced}${accuracyExamples}に/下がります。`,
  speed: `問題ごとの基準時間/以内なら/満点です。/超えると/下がります。/基準時間の${SHIKAKU_SPEED_ZERO_SCORE_RATIO}倍で/0点です。`,
} as const satisfies Record<keyof typeof SHIKAKU_SCORE_MAXIMUMS, string>;

function renderScoreRows(item: keyof typeof SHIKAKU_SCORE_MAXIMUMS) {
  if (item === "speed") {
    // 結果画面の採点基準の式の「決められる所を探し直す」「先を読む所」は、まだ遊んでいない人にも分かる言い方にする。
    return (
      <HowToPlayScoreRow
        measure="基準時間"
        text="四角が/多い問題ほど/長くなります。/次に/引く四角が/すぐに/見つからない問題や/先まで/考えないと/決まらない問題も/長くなります。"
      />
    );
  }
  return (
    <>
      <HowToPlayScoreRow
        measure={misplaced}
        text="部屋に/なった四角が/完成した盤面に/残っていないと/1回と/数えます。/同じ四角は/何度/消しても/1回です。"
        figure={<MisplacedCountFlows />}
      />
      <HowToPlayScoreRow
        measure={`「${undo}」・/「${restart}」`}
        text={`部屋に/なった四角が/消えたまま/完成すると/${misplaced}に/数えます。/押した回数では/点は/下がりません。`}
      />
      <HowToPlayScoreRow
        measure="赤い四角"
        text="何回/引いても/点は/下がりません。"
      />
    </>
  );
}

export function ShikakuHowToPlayDialog({
  open,
  onClose,
  onOpenTutorial,
}: ShikakuHowToPlayDialogProps) {
  return (
    <HowToPlayOverlay
      open={open}
      game={game}
      groundDesign={shikakuGroundDesign}
      description="数字を/手がかりに/盤面を/四角に/切り分ける/パズルです。"
      goal={<GoalPlayback />}
      onClose={onClose}
      onOpenTutorial={onOpenTutorial}
      rules={
        <>
          {renderRule({
            text: "数字と/マスの数が/同じ四角に/盤面を/切り分けます。",
            note: "数字と/マスの数が/同じ四角は/部屋に/なり/違う四角は/赤く/なります。",
            rule: "area",
            examples: areaExamples,
          })}
          {renderRule({
            text: "全ての四角に/数字が/1つだけ/入るように/盤面を/切り分けます。",
            note: "数字が/2つ以上/入った四角や/1つも/無い四角は/赤く/なります。",
            rule: "single-clue",
            examples: singleClueExamples,
          })}
          {renderRule({
            text: "盤面を/余りなく/切り分けます。",
            note: "余りが/無くなって/全ての四角が/部屋に/なると/完成です。",
            rule: "cover",
            examples: coverExamples,
          })}
          {renderRule({
            text: "部屋に/なった四角でも/場所が/違うことが/あります。",
            note: "数字が/1つだけで/マスの数と/同じ四角は/部屋に/なります。/床の色の違いは/隣の部屋と/見分けるためです。",
            rule: "placement",
            examples: placementExamples,
          })}
        </>
      }
      operations={
        <>
          <HowToPlaySection title="四角の引き方">
            {renderOperation(
              "引きたい四角の角のマスから/反対の角のマスまで/なぞって/離すと/四角が/引けます。",
              drawExample,
            )}
            <HowToPlayOperationRow
              visual={
                <span aria-hidden="true" inert {...playScene}>
                  <ShikakuCountTag count={drawExampleCellCount} />
                </span>
              }
              text="なぞっている間は/囲んだマスの数が/出ます。"
            />
            {renderOperation(
              "引くのを/やめるときは/なぞり始めたマスまで/戻って/離します。",
              cancelExample,
            )}
            {renderOperation(
              "引いてある四角に/重ねて/新しい四角を/引くと/重なった/前の四角が/消えます。",
              redrawExample,
            )}
            {renderOperation("四角を/押すと/消えます。", removeExample)}
          </HowToPlaySection>
          <HowToPlaySection title="やり直し">
            <HowToPlayOperationRow
              visual={
                <span aria-hidden="true" inert className="flex">
                  <UndoButton disabled={false} onUndo={ignoreFigurePress} />
                </span>
              }
              text={`「${undo}」を/押すと/1つ前の盤面に/戻ります。`}
              note={`時間と/採点に使う/${misplaced}の数は/戻りません。`}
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

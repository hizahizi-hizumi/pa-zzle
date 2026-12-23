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
import type { ShikakuExampleRule } from "@/games/shikaku/ui/ShikakuHowToPlayDialog/example-board";
import {
  areaExamples,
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

function ignoreFigurePress() {}

// 何が残り何が0に戻るかは、本番の session に合わせる。
const menuOperations: readonly HowToPlayMenuOperation[] = [
  {
    item: playMenuOperationItems.restart,
    text: `四角を/全部/消します。/時間と/${misplaced}は/そのまま/残ります。`,
  },
  {
    item: playMenuOperationItems.replay,
    text: `同じ問題を/最初から/やり直します。/時間も/${misplaced}も/0に/戻ります。`,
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
  { keys: ["Tab"], description: "盤面まで/進みます。" },
  {
    keys: shikakuArrowKeys.map(({ key }) => arrowKeyLabels[key]),
    description: "マスを/選びます。",
  },
  {
    keys: ["Enter", "Space"],
    description:
      "選んだマスから/引き始めます。/もう1回/押すと/四角を/引きます。",
  },
  {
    keys: [cancelKeyLabels[SHIKAKU_CANCEL_KEY]],
    description: "引くのを/やめます。",
  },
  { keys: shikakuRemoveKeys, description: "選んだマスの四角を/消します。" },
];

const scoreItems = Object.entries(SHIKAKU_SCORE_MAXIMUMS) as [
  keyof typeof SHIKAKU_SCORE_MAXIMUMS,
  number,
][];

/** 置き違いが四角の数と同じときの点。四角の数によらず同じになる。 */
const halfAccuracyScore = calculateShikakuAccuracyScore(1, 1);

const scoreLeads = {
  accuracy: `${misplaced}が/無ければ/満点です。/四角の数と/同じ回数/置き違えると/${halfAccuracyScore}点です。`,
  speed: `問題ごとの基準時間/以内なら/満点です。/超えると/下がります。/基準時間の${SHIKAKU_SPEED_ZERO_SCORE_RATIO}倍で/0点です。`,
} as const satisfies Record<keyof typeof SHIKAKU_SCORE_MAXIMUMS, string>;

function renderScoreRows(item: keyof typeof SHIKAKU_SCORE_MAXIMUMS) {
  if (item === "speed") {
    // 探し直す・先を読む所の呼び名は、結果画面の採点基準の式に合わせる。
    return (
      <HowToPlayScoreRow
        measure="基準時間"
        text="四角が/多い問題ほど/長くなります。/決められる所を/探し直す回数や/先を/読む所が/多い問題も/長くなります。"
      />
    );
  }
  return (
    <>
      <HowToPlayScoreRow
        measure={misplaced}
        text="銀紙に/包まれた四角が/最後の盤面に/残っていないと/1回と/数えます。/同じ四角は/何度/消しても/1回です。"
        figure={<MisplacedCountFlows />}
      />
      <HowToPlayScoreRow
        measure={`赤い四角・/「${undo}」・/「${restart}」`}
        text="何回/あっても/点は/下がりません。"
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
      description="数字を/手がかりに/盤面を/四角に/切り分ける/パズルです。"
      goal={<GoalPlayback />}
      onClose={onClose}
      onOpenTutorial={onOpenTutorial}
      rules={
        <>
          {renderRule({
            text: "数字と/同じマスの数の/四角に/切ります。",
            note: "マスの数が/違うと/赤く/なります。",
            rule: "area",
            examples: areaExamples,
          })}
          {renderRule({
            text: "どの四角にも/数字を/1つだけ/入れます。",
            note: "数字が/2つ以上の四角も/1つも/無い四角も/赤く/なります。",
            rule: "single-clue",
            examples: singleClueExamples,
          })}
          {renderRule({
            text: "盤面を/余りなく/切り分けます。",
            note: "全部の四角が/銀紙に/包まれて/余りが/無くなれば/完成です。",
            rule: "cover",
            examples: coverExamples,
          })}
          {renderRule({
            text: "銀紙に/包まれても/正しい場所とは/限りません。",
            note: "数字と/マスの数が/合えば/包まれます。/残りが切れなく/なったら/引き直します。",
            rule: "placement",
            examples: placementExamples,
          })}
        </>
      }
      operations={
        <>
          <HowToPlaySection title="四角の引き方">
            {renderOperation(
              "端のマスから/反対の端のマスまで/なぞって/離すと/四角が/引けます。",
              drawExample,
              "なぞる間は/囲んだマスの数が/出ます。/引くのを/やめるときは/始めのマスまで/戻って/離します。",
            )}
            {renderOperation(
              "ほかの四角に/重ねて/引くと/前の四角は/消えます。",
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
              text={`「${undo}」で/最後に/引いた四角や/消した四角を/元に/戻します。`}
              note="時間は/戻りません。"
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

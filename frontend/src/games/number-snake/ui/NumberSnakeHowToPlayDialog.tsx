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
import { NUMBER_SNAKE_DISPLAY_NAME } from "@/games/number-snake/display-name";
import {
  NUMBER_SNAKE_CORRECTION_PENALTY,
  NUMBER_SNAKE_SCORE_MAXIMUMS,
  NUMBER_SNAKE_SPEED_ZERO_SCORE_RATIO,
} from "@/games/number-snake/score";
import {
  type NumberSnakeArrowKeyMove,
  numberSnakeArrowKeys,
} from "@/games/number-snake/ui/board/keyboard-input";
import { CorrectionExamples } from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog/CorrectionExamples";
import {
  correctionFlows,
  crossedExample,
  filledExamples,
  fittingExample,
  linkedExamples,
  neighboringExamples,
  operationExamples,
  reddenedExamples,
} from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog/figure-boards";
import { GoalPlayback } from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog/GoalPlayback";
import { TouchableExample } from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog/TouchableExample";
import { numberSnakeGroundDesign } from "@/games/number-snake/ui/number-snake-ground-design";
import { numberSnakePictogram } from "@/games/number-snake/ui/number-snake-pictogram";
import { NUMBER_SNAKE_CORRECTION_LABEL } from "@/games/number-snake/ui/score-vocabulary";
import {
  PLAY_OPERATION_LABELS,
  SCORE_ITEM_LABELS,
} from "@/games/play-vocabulary";

type NumberSnakeHowToPlayDialogProps = {
  open: boolean;
  onClose: () => void;
  onOpenTutorial?: () => void;
};

const game = {
  name: NUMBER_SNAKE_DISPLAY_NAME,
  pictogram: numberSnakePictogram,
};

const { undo, restart } = PLAY_OPERATION_LABELS;

const menuOperations: readonly HowToPlayMenuOperation[] = [
  {
    item: playMenuOperationItems.restart,
    text: "置いた数字を/全部外して/最初から見えている数字だけの/盤面に/戻します。",
  },
  {
    item: playMenuOperationItems.replay,
    text: "同じ問題を/最初から/やり直します。",
    note: "時間も/置き直しの回数も/0に/戻ります。",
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
} as const satisfies Record<NumberSnakeArrowKeyMove["key"], string>;

const keyboardKeys: readonly HowToPlayKey[] = [
  { keys: ["Tab"], description: "盤面と/並んだ数字の間を/移ります。" },
  {
    keys: numberSnakeArrowKeys.map(({ key }) => arrowKeyLabels[key]),
    description:
      "盤面では/隣のマスへ/移ります。/並んだ数字では/隣の数字を/選びます。",
  },
  {
    keys: ["Enter", "Space"],
    description:
      "空いているマスでは/選んだ数字を/置けます。/置いた数字のマスでは/その数字が/外れます。",
  },
];

const scoreLeads = {
  speed: `問題ごとの基準時間/以内なら/満点です。/超えると/点が/下がります。/基準時間の${NUMBER_SNAKE_SPEED_ZERO_SCORE_RATIO}倍で/0点です。`,
  accuracy: `${NUMBER_SNAKE_SCORE_MAXIMUMS.accuracy}点から/始めて/置き直すたびに/点が/下がります。/0点より/下には/なりません。`,
} as const satisfies Record<keyof typeof NUMBER_SNAKE_SCORE_MAXIMUMS, string>;

const correctionExamples = [
  {
    flow: correctionFlows.moved,
    step: "外して/置く",
    caption: "後から/別のマスに/置き直す",
  },
  {
    flow: correctionFlows.movedTogether,
    step: "2つを/外して/置く",
    caption: "つながった数字を/まとめて/置き直す",
  },
  {
    flow: correctionFlows.returned,
    step: "外して/置く",
    caption: "外した数字を/同じマスに/置く",
  },
  {
    flow: correctionFlows.movedAtOnce,
    step: "外して/置く",
    caption: "置いたばかりの数字を/すぐに/別のマスに/置く",
  },
];

const undoCorrectionExamples = [
  {
    flow: correctionFlows.undoneAndReturned,
    step: `${undo}/2回で/置く`,
    caption: "外れた数字を/同じマスに/置く",
  },
  {
    flow: correctionFlows.undoneAndMoved,
    step: `${undo}/2回で/置く`,
    caption: "外れた数字を/別のマスに/置く",
  },
];

const scoreRows = {
  speed: (
    <HowToPlayScoreRow
      measure="基準時間"
      text="置く数字が/多い問題ほど/長くなります。/先まで/考えないと/決まらない数字が/多い問題も/長くなります。"
    />
  ),
  accuracy: (
    <>
      <HowToPlayScoreRow
        measure={NUMBER_SNAKE_CORRECTION_LABEL}
        deduction={`1回 −${NUMBER_SNAKE_CORRECTION_PENALTY}点`}
        text="置いた数字を/後から/別のマスに/置き直すと/1回と/数えます。/置いてすぐに/直したときは/数えません。"
        figure={<CorrectionExamples examples={correctionExamples} />}
      />
      <HowToPlayScoreRow
        measure={`${undo}・${restart}`}
        text="使っただけでは/点は/下がりません。/外れた数字を/置くときは/上と同じように/数えます。"
        figure={<CorrectionExamples examples={undoCorrectionExamples} />}
      />
    </>
  ),
} as const satisfies Record<keyof typeof NUMBER_SNAKE_SCORE_MAXIMUMS, unknown>;

const scoreItems = Object.entries(NUMBER_SNAKE_SCORE_MAXIMUMS) as [
  keyof typeof NUMBER_SNAKE_SCORE_MAXIMUMS,
  number,
][];

function ignorePress() {}

const reading = (
  <HowToPlaySection title="解き方のコツ">
    <li>
      <HowToPlayRule
        headingLevel={4}
        text="数字を/どのマスに/入れるか/決まらないときは/空いているマスを/1つ見て/そこに/入る数字を/探します。"
        note="右上のマスは/5とも6とも/隣り合わないので/4と7は/入りません。"
        arrangement="stacked"
        examples={<TouchableExample example={fittingExample} />}
      />
    </li>
    <li>
      <HowToPlayRule
        headingLevel={4}
        text="前の数字も/次の数字も/まだ置いていないときは/隣に/空いているマスが/2つ以上ある/マスに/入れます。"
        note="右の盤面では/4の隣の/空いているマスが/1つだけなので/3と5の/どちらかを/入れられなくなります。"
        examples={
          <>
            <TouchableExample example={neighboringExamples.enough} />
            <TouchableExample example={neighboringExamples.short} />
          </>
        }
      />
    </li>
  </HowToPlaySection>
);

const placing = (
  <HowToPlaySection title="置き方">
    <li>
      <HowToPlayRule
        headingLevel={4}
        text="盤面の下か右に/並んだ数字を/押すと/次に置く数字を/選べます。/空いているマスを/押すと/選んだ数字を/置けます。"
        note="1つ置いた後は/選び直さなくても/次の数字を/続けて/置けます。"
        arrangement="stacked"
        examples={
          <TouchableExample example={operationExamples.place} padShown />
        }
      />
    </li>
    <li>
      <HowToPlayRule
        headingLevel={4}
        text="数字のあるマスから/空いているマスへ/なぞると/続く数字を/順に/置けます。"
        note="1つ小さい数字を/選んでから/なぞると/小さくなる順に/置けます。"
        examples={
          <>
            <TouchableExample
              example={operationExamples.traceToLarger}
              traceable
            />
            <TouchableExample
              example={operationExamples.traceToSmaller}
              traceable
            />
          </>
        }
      />
    </li>
    <li>
      <HowToPlayRule
        headingLevel={4}
        text="置いた数字を/押すと/外れます。"
        arrangement="stacked"
        examples={<TouchableExample example={operationExamples.remove} />}
      />
    </li>
    <li>
      <HowToPlayRule
        headingLevel={4}
        text="最初から見えている/濃い丸の数字を/押すと/その次に/置く数字を/選べます。"
        note="選んだ数字と/盤面でいちばん近い/前後の数字が/大きくなって/輪で/囲まれます。"
        arrangement="stacked"
        examples={
          <TouchableExample example={operationExamples.selectNext} padShown />
        }
      />
    </li>
  </HowToPlaySection>
);

export function NumberSnakeHowToPlayDialog({
  open,
  onClose,
  onOpenTutorial,
}: NumberSnakeHowToPlayDialogProps) {
  return (
    <HowToPlayOverlay
      open={open}
      game={game}
      groundDesign={numberSnakeGroundDesign}
      description="数字を/順に/つないで/1匹の蛇に/する/パズルです。"
      goal={<GoalPlayback />}
      onClose={onClose}
      onOpenTutorial={onOpenTutorial}
      rules={
        <>
          <HowToPlayRule
            text="続く数字が/縦・横・斜めのどれかで/隣り合うように/入れます。"
            examples={
              <>
                <TouchableExample example={linkedExamples.connected} />
                <TouchableExample example={linkedExamples.separated} />
              </>
            }
          />
          <HowToPlayRule
            text="全部のマスに/数字を/1つずつ/入れます。/9マスの盤面なら/1から9までが/1つずつ/入ります。"
            examples={
              <>
                <TouchableExample example={filledExamples.unfilled} />
                <TouchableExample example={filledExamples.filled} />
              </>
            }
          />
          <HowToPlayRule
            text="道が/斜めに/交わるように/数字を/つなぐことも/できます。"
            arrangement="stacked"
            examples={<TouchableExample example={crossedExample} />}
          />
          <HowToPlayRule
            text="続く数字を/離れたマスに/置くと/両方の数字が/赤で/示されます。"
            note="続く数字と/隣り合っていれば/違うマスに/置いたときも/赤は/付きません。"
            examples={
              <>
                <TouchableExample example={reddenedExamples.unplaced} />
                <TouchableExample example={reddenedExamples.misplaced} />
              </>
            }
          />
          {reading}
        </>
      }
      operations={
        <>
          {placing}
          <HowToPlaySection
            title="やり直し"
            lead={`「${undo}」と/「${restart}」を/使っても/時間と/置き直しの回数は/元に/戻りません。`}
          >
            <HowToPlayOperationRow
              visual={
                <span aria-hidden="true" inert className="flex">
                  <UndoButton disabled={false} onUndo={ignorePress} />
                </span>
              }
              text={`「${undo}」を/押すと/1つ前の盤面に/戻ります。`}
              note={`なぞって置いた数字は/「${undo}」を/1回/押すと/まとめて/外れます。`}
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
          {scoreRows[item]}
        </HowToPlaySection>
      ))}
    />
  );
}

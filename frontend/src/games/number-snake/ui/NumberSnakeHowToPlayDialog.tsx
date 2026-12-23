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
import pictogramSvg from "@/games/number-snake/assets/pictogram.svg?raw";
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

const game = { name: NUMBER_SNAKE_DISPLAY_NAME, pictogramSvg };

const { undo, restart } = PLAY_OPERATION_LABELS;

const menuOperations: readonly HowToPlayMenuOperation[] = [
  {
    item: playMenuOperationItems.restart,
    text: "置いた数字を/全部外して/最初から見えている数字だけの/盤面に/戻します。",
    note: "時間と/置き直しの回数は/そのままです。",
  },
  {
    item: playMenuOperationItems.replay,
    text: "同じ問題を/最初から/やり直します。",
    note: "時間も/置き直しの回数も/0に/戻ります。",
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
} as const satisfies Record<NumberSnakeArrowKeyMove["key"], string>;

const keyboardKeys: readonly HowToPlayKey[] = [
  { keys: ["Tab"], description: "盤面と/下の数字へ/進みます。" },
  {
    keys: numberSnakeArrowKeys.map(({ key }) => arrowKeyLabels[key]),
    description: "マスを/選びます。/下の数字は/←→で/選びます。",
  },
  {
    keys: ["Enter", "Space"],
    description: "選んだマスか/数字を/押します。",
  },
];

const scoreLeads = {
  speed: `問題ごとの/基準時間以内なら/満点です。/超えると/下がります。/基準時間の/${NUMBER_SNAKE_SPEED_ZERO_SCORE_RATIO}倍で/0点です。`,
  accuracy: `${NUMBER_SNAKE_SCORE_MAXIMUMS.accuracy}点から/引いていきます。/0点より/下には/なりません。`,
} as const satisfies Record<keyof typeof NUMBER_SNAKE_SCORE_MAXIMUMS, string>;

const correctionExamples = [
  {
    flow: correctionFlows.moved,
    step: "外して/置く",
    caption: "前に置いた数字を/別のマスに/置き直す",
  },
  {
    flow: correctionFlows.movedTogether,
    step: "2つを/外して/置く",
    caption: "つながった数字を/まとめて/置き直す",
  },
  {
    flow: correctionFlows.returned,
    step: "外して/置く",
    caption: "外した数字を/同じマスに/戻す",
  },
  {
    flow: correctionFlows.movedAtOnce,
    step: "外して/置く",
    caption: "置いたばかりの数字を/別のマスに/移す",
  },
];

const scoreRows = {
  speed: (
    <HowToPlayScoreRow
      measure="基準時間"
      text="置く数字が/多い問題と/先を読む所が/多い問題ほど/長くなります。"
    />
  ),
  accuracy: (
    <>
      <HowToPlayScoreRow
        measure={NUMBER_SNAKE_CORRECTION_LABEL}
        deduction={`1回 −${NUMBER_SNAKE_CORRECTION_PENALTY}点`}
        text="前に置いた数字を/別のマスに/置き直した/回数です。/2つの数字を/入れ替えたときは/1回です。"
        figure={<CorrectionExamples examples={correctionExamples} />}
      />
      <HowToPlayScoreRow
        measure={`${undo}・${restart}`}
        text="使っても/点は/下がりません。/それまでの/置き直しの回数は/減りません。"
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
  <HowToPlaySection title="解き方の/コツ">
    <li>
      <HowToPlayRule
        headingLevel={4}
        text="数字の/入るマスが/決まらないときは/空いているマスに/入る数字を/探します。"
        note="下の盤面の/3と4と7は/入りそうなマスが/2つずつあります。/右上のマスに/入る数字は/3だけです。"
        arrangement="stacked"
        examples={<TouchableExample example={fittingExample} />}
      />
    </li>
    <li>
      <HowToPlayRule
        headingLevel={4}
        text="途中の数字の隣には/前の数字と/次の数字を入れる/2マスが/要ります。"
        note="道は/1つのマスを/1度だけ/通ります。"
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
        text="下の数字を/選んで/空いているマスを/押すと/置けます。/置くと/次の数字に/進みます。"
        note="選んでいる数字の/前後でいちばん近い数字に/輪が/付きます。"
        arrangement="stacked"
        examples={
          <TouchableExample example={operationExamples.place} padShown />
        }
      />
    </li>
    <li>
      <HowToPlayRule
        headingLevel={4}
        text="数字のあるマスから/なぞると/続く数字を/順に/置けます。/大きい数字から/小さい数字へも/なぞれます。"
        note="なぞったまま/指を戻すと/その分が/外れます。"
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
        text="大きい数字から/順に/置くこともできます。/7を/置くと/6・5と/小さい方へ/進みます。"
        arrangement="stacked"
        examples={
          <TouchableExample
            example={operationExamples.placeToSmaller}
            padShown
          />
        }
      />
    </li>
    <li>
      <HowToPlayRule
        headingLevel={4}
        text="最初から/見えている数字を/押すと/その先の/まだ置いていない数字を/選べます。"
        arrangement="stacked"
        examples={
          <TouchableExample
            example={operationExamples.selectFromBoard}
            padShown
          />
        }
      />
    </li>
    <li>
      <HowToPlayRule
        headingLevel={4}
        text="置いた数字を/押すと/外れます。"
        arrangement="stacked"
        examples={
          <TouchableExample example={operationExamples.remove} padShown />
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
      description="数字を/順に/つないで/1本の道に/する/パズルです。"
      goal={<GoalPlayback />}
      onClose={onClose}
      onOpenTutorial={onOpenTutorial}
      rules={
        <>
          <HowToPlayRule
            text="続く数字を/縦・横・斜めの/どれかで/隣り合わせます。"
            examples={
              <>
                <TouchableExample example={linkedExamples.connected} />
                <TouchableExample example={linkedExamples.separated} />
              </>
            }
          />
          <HowToPlayRule
            text="全部のマスに/1から/最後の数字までを/1つずつ/入れます。"
            examples={
              <>
                <TouchableExample example={filledExamples.unfilled} />
                <TouchableExample example={filledExamples.filled} />
              </>
            }
          />
          <HowToPlayRule
            text="道は/斜めに/交わっても/つながります。"
            arrangement="stacked"
            examples={<TouchableExample example={crossedExample} />}
          />
          <HowToPlayRule
            text="続く数字が/離れたときだけ/赤くなります。"
            note="間の数字が/まだ無いときと/マスを/間違えただけのときは/赤くなりません。"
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
          <HowToPlaySection title="やり直し">
            <HowToPlayOperationRow
              visual={
                <span aria-hidden="true" inert className="flex">
                  <UndoButton disabled={false} onUndo={ignorePress} />
                </span>
              }
              text={`「${undo}」を/押すと/1つ前の盤面に/戻ります。`}
              note="なぞって置いた数字は/まとめて/戻ります。/時間と/置き直しの回数は/そのままです。"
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

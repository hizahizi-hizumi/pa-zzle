import { useState } from "react";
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
import { MAGIC_SQUARE_DISPLAY_NAME } from "@/games/magic-square/display-name";
import { magicSquareBoardSizes } from "@/games/magic-square/problem/problem";
import {
  getMagicSquareMagicSum,
  getMagicSquareMaxValue,
} from "@/games/magic-square/puzzle/board";
import { MAGIC_SQUARE_MEMO_CAPACITY } from "@/games/magic-square/puzzle/rules";
import {
  MAGIC_SQUARE_CORRECTION_PENALTY,
  MAGIC_SQUARE_SCORE_MAXIMUMS,
  MAGIC_SQUARE_SPEED_ZERO_SCORE_RATIO,
} from "@/games/magic-square/score";
import { CorrectionCountExamples } from "@/games/magic-square/ui/MagicSquareHowToPlayDialog/CorrectionCountExamples";
import { MAGIC_SQUARE_EXAMPLE_SIZE } from "@/games/magic-square/ui/MagicSquareHowToPlayDialog/example-board";
import {
  createMagicSquareExampleSelections,
  MagicSquareExampleSelectionsContext,
} from "@/games/magic-square/ui/MagicSquareHowToPlayDialog/example-selection";
import {
  correctionCountFlows,
  givenRuleExample,
  lineRuleExample,
  memoClearedOperationExample,
  memoOperationExample,
  placeOperationExample,
  replaceOperationExample,
  usedValueRuleExample,
} from "@/games/magic-square/ui/MagicSquareHowToPlayDialog/figure-boards";
import { GoalPlayback } from "@/games/magic-square/ui/MagicSquareHowToPlayDialog/GoalPlayback";
import { OtherBoardSizesTable } from "@/games/magic-square/ui/MagicSquareHowToPlayDialog/OtherBoardSizesTable";
import { TouchableExample } from "@/games/magic-square/ui/MagicSquareHowToPlayDialog/TouchableExample";
import { magicSquareGroundDesign } from "@/games/magic-square/ui/magic-square-ground-design";
import { magicSquarePictogram } from "@/games/magic-square/ui/magic-square-pictogram";
import {
  MEMO_INPUT_LABEL,
  PLAY_OPERATION_LABELS,
  SCORE_ITEM_LABELS,
} from "@/games/play-vocabulary";

type MagicSquareHowToPlayDialogProps = {
  open: boolean;
  onClose: () => void;
  onOpenTutorial?: () => void;
};

const game = {
  name: MAGIC_SQUARE_DISPLAY_NAME,
  pictogram: magicSquarePictogram,
};

const { undo, restart } = PLAY_OPERATION_LABELS;

function ignoreFigurePress(): void {}

const menuOperations: readonly HowToPlayMenuOperation[] = [
  {
    item: playMenuOperationItems.restart,
    text: "置いた数を/外して/メモも/消して/最初の盤面に/戻します。/時間は/戻りません。/外した数の分だけ/置き直しが/増えます。",
  },
  {
    item: playMenuOperationItems.replay,
    text: "時間と/置き直しの回数も/0に戻して/同じ問題を/最初から/やり直します。",
  },
  {
    item: playMenuOperationItems.startNewProblem,
    text: "同じレベルのまま/問題を/変えます。",
  },
];

const otherBoardSizes = magicSquareBoardSizes.filter(
  (size) => size !== MAGIC_SQUARE_EXAMPLE_SIZE,
);
const otherBoardSizesTitle = `${otherBoardSizes.map((size) => `${size}×${size}`).join("と")}の盤面`;
const otherBoardSizesColumns = ["盤面", "置く数", "盤面の上の合計"] as const;
const otherBoardSizesRows = otherBoardSizes.map((size) => [
  `${size}×${size}`,
  `1〜${getMagicSquareMaxValue(size)}`,
  String(getMagicSquareMagicSum(size)),
]);

const scoreItems = Object.entries(MAGIC_SQUARE_SCORE_MAXIMUMS) as [
  keyof typeof MAGIC_SQUARE_SCORE_MAXIMUMS,
  number,
][];

const scoreLeads = {
  speed: `問題ごとの基準時間/以内なら/満点です。/超えるほど/下がって/基準時間の${MAGIC_SQUARE_SPEED_ZERO_SCORE_RATIO}倍で/0点に/なります。`,
  accuracy: `置き直しのたびに/${MAGIC_SQUARE_SCORE_MAXIMUMS.accuracy}点から/引きます。/0点より下には/なりません。`,
} as const satisfies Record<keyof typeof MAGIC_SQUARE_SCORE_MAXIMUMS, string>;

function renderScoreRows(item: keyof typeof MAGIC_SQUARE_SCORE_MAXIMUMS) {
  if (item === "speed") {
    return (
      <HowToPlayScoreRow
        measure="基準時間"
        text="盤面のマス・/空いたマスが/多い問題ほど/長くなります。/列の足してちょうどの組を/交わる列と/突き合わせて/決める所・/3マス空いた列の/組まで/読む所・/候補を絞り直す回数が/あると/その分/長くなります。"
      />
    );
  }
  return (
    <>
      <HowToPlayScoreRow
        measure="置き直し"
        deduction={`1回 −${MAGIC_SQUARE_CORRECTION_PENALTY}点`}
        text="置いた数が/外れるたびに/画面の上の「置き直し」が/増えます。/ただし/列の端の色を/変えなかった数は/ほかのマスを/選ぶ前に/直せば/数えません。"
        figure={
          <CorrectionCountExamples
            examples={[
              {
                figure: correctionCountFlows.changed,
                flow: "列の端の色を/変えた数を/置き換える",
              },
              {
                figure: correctionCountFlows.unchanged,
                flow: "列の端の色を/変えなかった数を/置き換える",
              },
            ]}
          />
        }
      />
      <HowToPlayScoreRow
        measure={`「${undo}」・「${restart}」`}
        text={`「${undo}」で/外れた数も/同じように/数えます。/「${restart}」で/外れた数は/どれも/数えます。`}
      />
    </>
  );
}

export function MagicSquareHowToPlayDialog({
  open,
  onClose,
  onOpenTutorial,
}: MagicSquareHowToPlayDialogProps) {
  const [exampleSelections] = useState(createMagicSquareExampleSelections);
  return (
    <MagicSquareExampleSelectionsContext value={exampleSelections}>
      <HowToPlayOverlay
        open={open}
        game={game}
        groundDesign={magicSquareGroundDesign}
        description="1・2・3…と続く数を/1回ずつ/マスに/置いて/縦・横・斜めのどの列も/同じ合計に/そろえる/パズルです。"
        goal={<GoalPlayback />}
        onClose={onClose}
        onOpenTutorial={onOpenTutorial}
        rules={
          <>
            <HowToPlayRule
              text="縦・横・斜めのどの列も/足して/盤面の上の合計に/なれば/完成です。"
              note="列の端の合計は/そろうと/薄く/なります。/埋まって/合計が/合わないときと/空きがあるのに/盤面の上の合計に/届いたときは/赤に/なります。"
              arrangement={lineRuleExample.arrangement}
              examples={
                <TouchableExample example={lineRuleExample} caption="line" />
              }
            />
            <HowToPlayRule
              text="盤面に/まだ無い数を/置けます。"
              arrangement={usedValueRuleExample.arrangement}
              examples={
                <TouchableExample
                  example={usedValueRuleExample}
                  caption="used-values"
                />
              }
            />
            <HowToPlayRule
              text="最初から/置いてある数は/変えられません。"
              arrangement={givenRuleExample.arrangement}
              examples={
                <TouchableExample example={givenRuleExample} caption="given" />
              }
            />
            <HowToPlaySection title={otherBoardSizesTitle}>
              <li>
                <OtherBoardSizesTable
                  columns={otherBoardSizesColumns}
                  rows={otherBoardSizesRows}
                />
              </li>
            </HowToPlaySection>
          </>
        }
        operations={
          <>
            <HowToPlaySection title="置き方">
              <li>
                <HowToPlayRule
                  headingLevel={4}
                  text="マスを押して/選ぶと/そのマスを通る/列が/濃くなります。/盤面の下に/並んだ数を/押すと/そのマスに/置けます。"
                  arrangement={placeOperationExample.arrangement}
                  examples={
                    <TouchableExample example={placeOperationExample} />
                  }
                />
              </li>
              <li>
                <HowToPlayRule
                  headingLevel={4}
                  text="置いた数を/選んで/別の数を/押すと/置き換えられます。"
                  note="同じ数を/もう一度/押すと/外せます。"
                  arrangement={replaceOperationExample.arrangement}
                  examples={
                    <TouchableExample example={replaceOperationExample} />
                  }
                />
              </li>
            </HowToPlaySection>
            <HowToPlaySection title="メモ">
              <li>
                <HowToPlayRule
                  headingLevel={4}
                  text={`空いたマスを/選んで/「${MEMO_INPUT_LABEL}」のボタンを/押してから/数を/押すと/メモを/1マスに/${MAGIC_SQUARE_MEMO_CAPACITY}つまで/書けます。`}
                  note={`同じ数を/もう一度/押すと/消えます。/「${MEMO_INPUT_LABEL}」のボタンを/もう一度/押すと/また/数を/置けます。`}
                  arrangement={memoOperationExample.arrangement}
                  examples={
                    <TouchableExample
                      example={memoOperationExample}
                      caption="memo"
                    />
                  }
                />
              </li>
              <li>
                <HowToPlayRule
                  headingLevel={4}
                  text="数を/置くと/同じ数のメモは/どのマスからも/消えます。"
                  note="置いたマスに/残っていた/メモは/数を/外すと/戻ります。"
                  arrangement={memoClearedOperationExample.arrangement}
                  examples={
                    <TouchableExample example={memoClearedOperationExample} />
                  }
                />
              </li>
            </HowToPlaySection>
            <HowToPlaySection title="やり直し">
              <HowToPlayOperationRow
                visual={
                  <span
                    {...getPlaySceneAttributes(magicSquareGroundDesign)}
                    aria-hidden="true"
                    inert
                    className="flex"
                  >
                    <UndoButton disabled={false} onUndo={ignoreFigurePress} />
                  </span>
                }
                text={`「${undo}」で/置いた数も/メモも/1つ前に/戻せます。`}
                note={`「${undo}」で/外れた数も/画面の上の「置き直し」に/数えます。`}
              />
              <HowToPlayMenuOperations operations={menuOperations} />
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
    </MagicSquareExampleSelectionsContext>
  );
}

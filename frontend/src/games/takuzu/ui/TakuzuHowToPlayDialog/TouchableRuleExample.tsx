import { HowToPlayExample } from "@/components/HowToPlayExample";
import { takuzuTileNames } from "@/games/takuzu/ui/board/tile-names";
import {
  findTakuzuExampleHintCell,
  getTakuzuExampleLineTileCounts,
  judgeTakuzuExample,
  listTakuzuExampleDifferingColumns,
  listTakuzuExampleViolations,
  type TakuzuExampleBoard,
  type TakuzuExampleViolation,
} from "@/games/takuzu/ui/TakuzuHowToPlayDialog/example-board";
import type {
  TakuzuHowToPlayFigureBoard,
  TakuzuHowToPlayViolation,
} from "@/games/takuzu/ui/TakuzuHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/takuzu/ui/TakuzuHowToPlayDialog/HowToPlayFigure";
import { useShownVerdict } from "@/games/takuzu/ui/TakuzuHowToPlayDialog/TouchableRuleExample/use-shown-verdict";
import { useTouchableExample } from "@/games/takuzu/ui/TakuzuHowToPlayDialog/use-touchable-example";
import { VerdictCaption } from "@/games/takuzu/ui/TakuzuHowToPlayDialog/VerdictCaption";

type TouchableRuleExampleProps = {
  board: TakuzuHowToPlayFigureBoard;
  rule: TakuzuHowToPlayViolation;
  showsTileCounts?: boolean;
  marksRowDifferences?: boolean;
  centeredInRowCount?: number;
};

const waitsForFilledLines = {
  run: false,
  overfilled: true,
  duplicate: true,
} as const satisfies Record<TakuzuHowToPlayViolation, boolean>;

function describeViolation(violation: TakuzuExampleViolation): string {
  switch (violation.kind) {
    case "run":
      return "3つ以上続いている";
    case "overfilled":
      return `${takuzuTileNames[violation.tile]}が${violation.count}つ`;
    case "duplicate":
      return "同じ並び";
  }
}

function describeOtherViolations(
  example: TakuzuExampleBoard,
  rule: TakuzuHowToPlayViolation,
): string | undefined {
  const descriptions = listTakuzuExampleViolations(example)
    .filter(({ kind }) => kind !== rule)
    .map(describeViolation);
  return descriptions.length > 0 ? descriptions.join("・") : undefined;
}

export function TouchableRuleExample({
  board,
  rule,
  showsTileCounts = false,
  marksRowDifferences = false,
  centeredInRowCount,
}: TouchableRuleExampleProps) {
  const { example, tap } = useTouchableExample(board);
  // 違反の印と判定の言葉を同じ描画で替えるため、同じ姿から求める。
  const shown = useShownVerdict(
    example,
    judgeTakuzuExample(example, waitsForFilledLines[rule]),
  );
  const hintCell = findTakuzuExampleHintCell(board, example);

  return (
    <HowToPlayExample
      figure={
        <HowToPlayFigure
          example={example}
          markedExample={shown.example}
          size="example"
          pressedCells={hintCell === null ? undefined : [hintCell]}
          marksRowDifferences={marksRowDifferences}
          marksOverfilledTiles={showsTileCounts}
          centeredInRowCount={centeredInRowCount}
          onTapCell={tap}
        />
      }
      caption={
        <VerdictCaption
          verdict={shown.verdict}
          reason={describeOtherViolations(shown.example, rule)}
          differenceLegend={
            marksRowDifferences
              ? listTakuzuExampleDifferingColumns(example).length > 0
                ? "shown"
                : "reserved"
              : undefined
          }
          tileCounts={
            showsTileCounts
              ? getTakuzuExampleLineTileCounts(shown.example, {
                  axis: "row",
                  index: 0,
                })
              : undefined
          }
        />
      }
    />
  );
}

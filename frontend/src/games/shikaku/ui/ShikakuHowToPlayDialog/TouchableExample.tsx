import { HowToPlayExample } from "@/components/HowToPlayExample";
import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import { HowToPlayVerdict } from "@/components/HowToPlayVerdict";
import {
  listShikakuRectangleCellIndices,
  type ShikakuBoard as ShikakuBoardState,
} from "@/games/shikaku/puzzle/board";
import type { ShikakuDrawnRectangle } from "@/games/shikaku/puzzle/wrapping";
import { ShikakuBoard } from "@/games/shikaku/ui/board/ShikakuBoard";
import {
  judgeShikakuExample,
  type ShikakuExampleRule,
} from "@/games/shikaku/ui/ShikakuHowToPlayDialog/example-board";
import type {
  ShikakuExampleHint,
  ShikakuHowToPlayExample,
} from "@/games/shikaku/ui/ShikakuHowToPlayDialog/figure-boards";
import {
  getShikakuFigureBoxStyle,
  shikakuExampleCellClassName,
} from "@/games/shikaku/ui/ShikakuHowToPlayDialog/figure-size";
import { useTouchableExample } from "@/games/shikaku/ui/ShikakuHowToPlayDialog/use-touchable-example";
import { cn } from "@/lib/utils";

type TouchableExampleProps = {
  example: ShikakuHowToPlayExample;
  /** 渡すと、例の下に、このルールで見た今の盤面の判定を出す。 */
  rule?: ShikakuExampleRule;
};

type ShownHint = { cellIndex: number; showsPointer: boolean };

/** 指は始めるマスにだけ置き、なぞり始めたら、終わりのマスの枠だけを残す。 */
function listShownHints(
  hint: ShikakuExampleHint,
  drafting: boolean,
): ShownHint[] {
  const start = {
    cellIndex: hint.type === "trace" ? hint.startCell : hint.cell,
    showsPointer: true,
  };
  return [
    ...(drafting ? [] : [start]),
    ...(hint.type === "trace"
      ? [{ cellIndex: hint.endCell, showsPointer: false }]
      : []),
  ];
}

function isWrappedCell(
  { columns }: ShikakuBoardState,
  rectangles: readonly ShikakuDrawnRectangle[],
  cellIndex: number,
): boolean {
  return rectangles.some(
    (rectangle) =>
      rectangle.wrapIndex !== null &&
      listShikakuRectangleCellIndices({ columns }, rectangle).includes(
        cellIndex,
      ),
  );
}

export function TouchableExample({ example, rule }: TouchableExampleProps) {
  const {
    rectangles,
    changed,
    drafting,
    drawRectangle,
    removeRectangle,
    resizeDraft,
    changeDrafting,
  } = useTouchableExample(example);
  const { board, hint } = example;
  // 触る前は、手がかりの手を始めるマスのほかでは遊び方を指で送れるようにし、触った後は、どのマスからもなぞれるようにする。
  const untouchedLockCells = hint.type === "trace" ? [hint.startCell] : [];

  function renderVerdict(shownRule: ShikakuExampleRule) {
    const { verdict, label, ruleReason } = judgeShikakuExample(shownRule, {
      board,
      rectangles,
    });
    return (
      <HowToPlayVerdict
        verdict={verdict}
        labels={{ allowed: label, disallowed: label }}
        ruleReason={ruleReason}
      />
    );
  }

  return (
    <HowToPlayExample
      figure={
        <div
          className={cn("shrink-0", shikakuExampleCellClassName)}
          style={getShikakuFigureBoxStyle(board)}
        >
          <ShikakuBoard
            board={board}
            rectangles={rectangles}
            interactionDisabled={false}
            cellOverlays={
              changed
                ? undefined
                : new Map(
                    listShownHints(hint, drafting).map(
                      ({ cellIndex, showsPointer }) => [
                        cellIndex,
                        <HowToPlayPressHint
                          key={cellIndex}
                          ground={
                            isWrappedCell(board, rectangles, cellIndex)
                              ? "light"
                              : "dark"
                          }
                          outline="square"
                          pointer={showsPointer ? "center" : "none"}
                        />,
                      ],
                    ),
                  )
            }
            touchLockCells={changed ? undefined : untouchedLockCells}
            onDrawRectangle={drawRectangle}
            onRemoveRectangle={removeRectangle}
            onDraftResize={resizeDraft}
            onDraftingChange={changeDrafting}
          />
        </div>
      }
      caption={rule === undefined ? undefined : renderVerdict(rule)}
    />
  );
}

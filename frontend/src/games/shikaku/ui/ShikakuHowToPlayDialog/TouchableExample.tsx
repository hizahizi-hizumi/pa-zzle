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

function pointAt(cellIndex: number): ShownHint {
  return { cellIndex, showsPointer: true };
}

function frame(cellIndex: number): ShownHint {
  return { cellIndex, showsPointer: false };
}

/** 指は始めるマスにだけ置き、なぞり始めたら、次に向かうマスの枠だけを残す。 */
function listShownHints(
  hint: ShikakuExampleHint,
  { drafting, turned }: { drafting: boolean; turned: boolean },
): ShownHint[] {
  switch (hint.type) {
    case "press":
      return drafting ? [] : [pointAt(hint.cell)];
    case "trace":
      return drafting
        ? [frame(hint.endCell)]
        : [pointAt(hint.startCell), frame(hint.endCell)];
    case "trace-back":
      if (!drafting) {
        return [pointAt(hint.startCell), frame(hint.turnCell)];
      }
      return [frame(turned ? hint.startCell : hint.turnCell)];
  }
}

/** なぞる手の始めと終わりのマスの上でだけ、指のスクロールを止める。ほかのマスの上では、触った後も遊び方を指で送れる。 */
function listTouchLockCells(hint: ShikakuExampleHint): readonly number[] {
  switch (hint.type) {
    case "press":
      return [];
    case "trace":
      return [hint.startCell, hint.endCell];
    case "trace-back":
      return [hint.startCell, hint.turnCell];
  }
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
    turned,
    drawRectangle,
    removeRectangle,
    resizeDraft,
    changeDrafting,
  } = useTouchableExample(example);
  const { board, hint } = example;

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
                    listShownHints(hint, { drafting, turned }).map(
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
            touchLockCells={listTouchLockCells(hint)}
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

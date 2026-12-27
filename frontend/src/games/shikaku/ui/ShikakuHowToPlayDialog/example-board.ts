import {
  areSameShikakuRectangles,
  createShikakuRectangleBetweenCells,
  getShikakuRectangleArea,
  listShikakuRectangleCellIndices,
  type ShikakuBoard,
  type ShikakuRectangle,
} from "@/games/shikaku/puzzle/board";
import {
  isShikakuRectangleFitting,
  isShikakuSolved,
} from "@/games/shikaku/puzzle/rules";
import type { ShikakuDrawnRectangle } from "@/games/shikaku/puzzle/transitions";
import { drawShikakuRectangles } from "@/games/shikaku/puzzle/transitions";
import {
  placementSolution,
  type ShikakuHowToPlayExample,
} from "@/games/shikaku/ui/ShikakuHowToPlayDialog/figure-boards";

export type ShikakuExampleRule = "area" | "single-clue" | "cover" | "placement";

export type ShikakuExampleJudgment = {
  verdict: "allowed" | "disallowed" | "incomplete";
  /** 判定の言葉。`incomplete` では出さない。 */
  label: string;
  ruleReason?: string;
};

type ShikakuExampleBoard = {
  board: ShikakuBoard;
  rectangles: readonly ShikakuDrawnRectangle[];
};

export function createShikakuExampleRectangles({
  board,
  drawn,
}: ShikakuHowToPlayExample): readonly ShikakuDrawnRectangle[] {
  return drawShikakuRectangles(board, drawn);
}

function isEveryRectangleIn(
  rectangles: readonly ShikakuRectangle[],
  others: readonly ShikakuRectangle[],
): boolean {
  return rectangles.every((rectangle) =>
    others.some((other) => areSameShikakuRectangles(rectangle, other)),
  );
}

export function isShikakuExampleChanged(
  { drawn }: ShikakuHowToPlayExample,
  rectangles: readonly ShikakuRectangle[],
): boolean {
  return (
    rectangles.length !== drawn.length || !isEveryRectangleIn(rectangles, drawn)
  );
}

/** 手がかりどおりになぞったときに囲むマスの数。 */
export function countShikakuExampleTracedCells({
  board,
  hint,
}: ShikakuHowToPlayExample): number {
  if (hint.type === "press") {
    return 0;
  }
  return getShikakuRectangleArea(
    createShikakuRectangleBetweenCells(
      board,
      hint.startCell,
      hint.type === "trace" ? hint.endCell : hint.turnCell,
    ),
  );
}

function countClues(board: ShikakuBoard, rectangle: ShikakuRectangle): number {
  return listShikakuRectangleCellIndices(board, rectangle).filter(
    (cellIndex) => board.clues[cellIndex] !== null,
  ).length;
}

function describeClueCount(count: number): string {
  return count === 0 ? "数字が無い" : `数字が${count}つ`;
}

/** 赤い四角が、どの決まりに反しているか。例が教えるルールと別のルールに反したときも、起きたことをそのまま言う。 */
function describeViolation(
  board: ShikakuBoard,
  rectangle: ShikakuRectangle,
): string {
  const clueCount = countClues(board, rectangle);
  return clueCount === 1
    ? `${getShikakuRectangleArea(rectangle)}マス`
    : describeClueCount(clueCount);
}

function countUncoveredCells({
  board,
  rectangles,
}: ShikakuExampleBoard): number {
  return rectangles.reduce(
    (count, rectangle) => count - getShikakuRectangleArea(rectangle),
    board.clues.length,
  );
}

const incomplete = {
  verdict: "incomplete",
  label: "",
} as const satisfies ShikakuExampleJudgment;

const solved = {
  verdict: "allowed",
  label: "余りなし",
} as const satisfies ShikakuExampleJudgment;

function describeAllowed(
  rule: Exclude<ShikakuExampleRule, "cover" | "placement">,
  board: ShikakuBoard,
  rectangle: ShikakuRectangle,
): string {
  return rule === "area"
    ? `${getShikakuRectangleArea(rectangle)}マス`
    : describeClueCount(countClues(board, rectangle));
}

export function judgeShikakuExample(
  rule: ShikakuExampleRule,
  { board, rectangles }: ShikakuExampleBoard,
): ShikakuExampleJudgment {
  const latest = rectangles.at(-1);
  if (latest === undefined) {
    return incomplete;
  }
  const violating = rectangles.findLast(
    (rectangle) => !isShikakuRectangleFitting(board, rectangle),
  );
  if (violating !== undefined) {
    return {
      verdict: "disallowed",
      label: describeViolation(board, violating),
    };
  }

  switch (rule) {
    case "area":
    case "single-clue":
      return {
        verdict: "allowed",
        label: describeAllowed(rule, board, latest),
      };
    case "cover":
      return isShikakuSolved(board, rectangles)
        ? solved
        : {
            ...incomplete,
            ruleReason: `余り${countUncoveredCells({ board, rectangles })}マス`,
          };
    case "placement":
      if (isShikakuSolved(board, rectangles)) {
        return solved;
      }
      return isEveryRectangleIn(rectangles, placementSolution)
        ? { verdict: "allowed", label: "余りも分けられる" }
        : { verdict: "disallowed", label: "余りを分けられない" };
  }
}

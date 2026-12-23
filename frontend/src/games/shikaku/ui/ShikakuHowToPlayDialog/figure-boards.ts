import {
  parseShikakuBoard,
  type ShikakuBoard,
  type ShikakuRectangle,
} from "@/games/shikaku/puzzle/board";
import { drawShikakuRectangles } from "@/games/shikaku/puzzle/transitions";
import type { ShikakuDrawnRectangle } from "@/games/shikaku/puzzle/wrapping";

export type ShikakuFigure = {
  board: ShikakuBoard;
  rectangles: readonly ShikakuDrawnRectangle[];
};

function createFigure(
  board: ShikakuBoard,
  drawnInOrder: readonly ShikakuRectangle[],
): ShikakuFigure {
  return { board, rectangles: drawShikakuRectangles(board, drawnInOrder) };
}

export type ShikakuRuleExample = {
  figure: ShikakuFigure;
  verdict: "allowed" | "disallowed" | "incomplete";
};

export const goalFigure = createFigure(
  parseShikakuBoard(["..6.", "...2", "....", "4..4"]),
  [
    { top: 0, left: 0, height: 2, width: 3 },
    { top: 0, left: 3, height: 2, width: 1 },
    { top: 2, left: 0, height: 2, width: 2 },
    { top: 2, left: 2, height: 2, width: 2 },
  ],
);

const areaBoard = parseShikakuBoard(["...", ".6.", "..."]);

export const areaExamples: readonly ShikakuRuleExample[] = [
  {
    figure: createFigure(areaBoard, [{ top: 0, left: 0, height: 2, width: 3 }]),
    verdict: "allowed",
  },
  {
    figure: createFigure(areaBoard, [{ top: 0, left: 0, height: 2, width: 2 }]),
    verdict: "disallowed",
  },
];

const singleClueBoard = parseShikakuBoard(["4..", "..2", "..."]);

export const singleClueExamples: readonly ShikakuRuleExample[] = [
  {
    figure: createFigure(singleClueBoard, [
      { top: 0, left: 0, height: 2, width: 2 },
    ]),
    verdict: "allowed",
  },
  {
    figure: createFigure(singleClueBoard, [
      { top: 0, left: 0, height: 2, width: 3 },
    ]),
    verdict: "disallowed",
  },
];

const coverBoard = parseShikakuBoard(["3..", "...", ".6."]);

export const coverExamples: readonly ShikakuRuleExample[] = [
  {
    figure: createFigure(coverBoard, [
      { top: 0, left: 0, height: 1, width: 3 },
      { top: 1, left: 0, height: 2, width: 3 },
    ]),
    verdict: "allowed",
  },
  {
    figure: createFigure(coverBoard, [
      { top: 0, left: 0, height: 1, width: 3 },
    ]),
    verdict: "incomplete",
  },
];

import {
  type PearlLoopBoard,
  parsePearlLoopBoard,
} from "@/games/pearl-loop/puzzle/board";
import {
  createEmptyPearlLoopEdgeStates,
  type PearlLoopEdgeStates,
} from "@/games/pearl-loop/puzzle/edge-state";
import { findPearlLoopEdgeBetween } from "@/games/pearl-loop/puzzle/grid";
import { findPearlLoopOnlyLoop } from "@/games/pearl-loop/puzzle/loop";
import { parsePearlLoopThreads } from "@/games/pearl-loop/puzzle/thread-notation";

export type PearlLoopFigureState = {
  board: PearlLoopBoard;
  edgeStates: PearlLoopEdgeStates;
};

export type PearlLoopRuleFigure = PearlLoopFigureState & {
  id: string;
  label: string;
  verdict: "allowed" | "disallowed";
};

const blackBoard = parsePearlLoopBoard(["B..", "...", "..."]);
const whiteBoard = parsePearlLoopBoard(["...", ".W.", "..."]);
const loopBoard = parsePearlLoopBoard(["B...", "...W", "...."]);

export const blackFigures: readonly PearlLoopRuleFigure[] = [
  {
    id: "black-turn",
    label: "曲がり、前と次はまっすぐ",
    verdict: "allowed",
    board: blackBoard,
    edgeStates: parsePearlLoopThreads(["┌─╴", "│・・", "╵・・"]),
  },
  {
    id: "black-turn-next",
    label: "すぐ次で曲がった",
    verdict: "disallowed",
    board: blackBoard,
    edgeStates: parsePearlLoopThreads(["┌┐・", "│╵・", "╵・・"]),
  },
];

export const whiteFigures: readonly PearlLoopRuleFigure[] = [
  {
    id: "white-straight",
    label: "まっすぐ通り、次で曲がる",
    verdict: "allowed",
    board: whiteBoard,
    edgeStates: parsePearlLoopThreads(["・・╷", "╶─┘", "・・・"]),
  },
  {
    id: "white-turn",
    label: "真珠で曲がった",
    verdict: "disallowed",
    board: whiteBoard,
    edgeStates: parsePearlLoopThreads(["・╷・", "╶┘・", "・・・"]),
  },
];

export const loopFigures: readonly PearlLoopRuleFigure[] = [
  {
    id: "one-loop",
    label: "全部の真珠を通る",
    verdict: "allowed",
    board: loopBoard,
    edgeStates: parsePearlLoopThreads(["┌──┐", "│・・│", "└──┘"]),
  },
  {
    id: "missed-pearl",
    label: "通っていない真珠がある",
    verdict: "disallowed",
    board: loopBoard,
    edgeStates: parsePearlLoopThreads(["┌─┐・", "│・│・", "└─┘・"]),
  },
];

const tapBoard = parsePearlLoopBoard(["W."]);
const blankTapEdges = createEmptyPearlLoopEdgeStates(tapBoard);

export const tapFigures: readonly (PearlLoopFigureState & {
  label: string;
})[] = [
  { label: "空白", board: tapBoard, edgeStates: blankTapEdges },
  { label: "×", board: tapBoard, edgeStates: blankTapEdges.with(0, "cross") },
];

const goalBoard = parsePearlLoopBoard(["B....", "..W..", ".W...", "....B"]);
const goalEdgeStates = parsePearlLoopThreads([
  "┌───┐",
  "│┌─┐│",
  "││┌┘│",
  "└┘└─┘",
]);
const goalLoopCells = findPearlLoopOnlyLoop(goalBoard, goalEdgeStates) ?? [];

export const goalThreadCount = goalLoopCells.length;

/** 答えの輪を、左上の真珠からたどって `drawnCount` 本だけ引いた盤面。 */
export function createGoalFigure(drawnCount: number): PearlLoopFigureState {
  const edgeStates = goalLoopCells
    .slice(0, drawnCount)
    .reduce(function drawNext(drawn, cell, order) {
      const next = goalLoopCells[(order + 1) % goalLoopCells.length] ?? cell;
      const edge = findPearlLoopEdgeBetween(goalBoard, cell, next);
      return edge === null ? drawn : drawn.with(edge, "thread");
    }, createEmptyPearlLoopEdgeStates(goalBoard));
  return { board: goalBoard, edgeStates };
}

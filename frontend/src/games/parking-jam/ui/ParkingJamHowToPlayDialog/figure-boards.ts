import type {
  ParkingJamBoard,
  ParkingJamMove,
} from "@/games/parking-jam/puzzle/board";
import type { ParkingJamMoveBlocker } from "@/games/parking-jam/puzzle/rules";
import { parseParkingJamBoardNotation } from "@/games/parking-jam/ui/board/parking-jam-board-notation";

export type ParkingJamHowToPlayGesture = "swipe" | "tap";

export type ParkingJamHowToPlayBlocker = Exclude<
  ParkingJamMoveBlocker["kind"],
  "invalid-direction"
>;

export type ParkingJamHowToPlayExample = {
  board: ParkingJamBoard;
  moves: readonly ParkingJamMove[];
  gesture: ParkingJamHowToPlayGesture;
  unmarkedMoves?: readonly ParkingJamMove[];
  taughtBlocker?: ParkingJamHowToPlayBlocker;
};

type ParkingJamHowToPlayGoal = {
  board: ParkingJamBoard;
  moves: readonly ParkingJamMove[];
};

export const straightRuleExample: ParkingJamHowToPlayExample = {
  board: parseParkingJamBoardNotation({
    rows: [".a.", ".a.", "..."],
    roadOpenings: [
      { side: "up", startOffset: 1, length: 1 },
      { side: "down", startOffset: 1, length: 1 },
    ],
  }),
  moves: [{ vehicleId: "a", direction: "down" }],
  gesture: "swipe",
};

export const roadRuleExample: ParkingJamHowToPlayExample = {
  taughtBlocker: "wall",
  board: parseParkingJamBoardNotation({
    rows: ["aa..", "...."],
    roadOpenings: [
      { side: "left", startOffset: 0, length: 1 },
      { side: "right", startOffset: 1, length: 1 },
    ],
  }),
  moves: [{ vehicleId: "a", direction: "right" }],
  gesture: "swipe",
};

export const planterRuleExample: ParkingJamHowToPlayExample = {
  taughtBlocker: "fixed-area",
  board: parseParkingJamBoardNotation({
    rows: ["aa.#", "...."],
    roadOpenings: [
      { side: "left", startOffset: 0, length: 1 },
      { side: "right", startOffset: 0, length: 1 },
    ],
  }),
  moves: [{ vehicleId: "a", direction: "right" }],
  gesture: "swipe",
};

export const carRuleExample: ParkingJamHowToPlayExample = {
  taughtBlocker: "vehicle",
  board: parseParkingJamBoardNotation({
    rows: ["...b", "aa.b", "...b"],
    roadOpenings: [
      { side: "up", startOffset: 3, length: 1 },
      { side: "right", startOffset: 1, length: 1 },
      { side: "down", startOffset: 3, length: 1 },
    ],
  }),
  moves: [
    { vehicleId: "b", direction: "up" },
    { vehicleId: "a", direction: "right" },
  ],
  gesture: "swipe",
  unmarkedMoves: [{ vehicleId: "a", direction: "left" }],
};

export const swipeOperationExample: ParkingJamHowToPlayExample = {
  board: parseParkingJamBoardNotation({
    rows: ["aa.", "..."],
    roadOpenings: [
      { side: "left", startOffset: 0, length: 1 },
      { side: "right", startOffset: 0, length: 1 },
    ],
  }),
  moves: [{ vehicleId: "a", direction: "right" }],
  gesture: "swipe",
};

export const tapOperationExample: ParkingJamHowToPlayExample = {
  board: parseParkingJamBoardNotation({
    rows: ["...", ".a.", ".a."],
    roadOpenings: [
      { side: "up", startOffset: 1, length: 1 },
      { side: "down", startOffset: 1, length: 1 },
    ],
  }),
  moves: [{ vehicleId: "a", direction: "up" }],
  gesture: "tap",
};

export const goalFigure: ParkingJamHowToPlayGoal = {
  board: parseParkingJamBoardNotation({
    rows: ["abbb.", "a.c#.", "ddcee", "...ff"],
    roadOpenings: [
      { side: "up", startOffset: 1, length: 2 },
      { side: "right", startOffset: 0, length: 1 },
      { side: "right", startOffset: 2, length: 2 },
      { side: "down", startOffset: 0, length: 2 },
    ],
  }),
  moves: [
    { vehicleId: "b", direction: "right" },
    { vehicleId: "c", direction: "up" },
    { vehicleId: "e", direction: "right" },
    { vehicleId: "d", direction: "right" },
    { vehicleId: "a", direction: "down" },
    { vehicleId: "f", direction: "right" },
  ],
};

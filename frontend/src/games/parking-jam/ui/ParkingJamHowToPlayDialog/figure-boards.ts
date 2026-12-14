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
  /** 例が教えるルールとは別のルールで出られない手の印を混ぜない。 */
  unmarkedMoves?: readonly ParkingJamMove[];
  taughtBlocker?: ParkingJamHowToPlayBlocker;
};

type ParkingJamHowToPlayGoal = {
  board: ParkingJamBoard;
  moves: readonly ParkingJamMove[];
};

/** 空いたマスで止まらず道路まで走り抜けることを見せる。 */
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

/** 読み違えやすい方向を実際に試させる。 */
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

/** 車の端の札が植え込みに重ならないよう、間を空ける。 */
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

/** 長い車も同じルールで出られることを見せる。札が車に重ならないよう、間を空ける。 */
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

/** 植え込みは最後まで動かない物として見せる。 */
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

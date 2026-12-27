import {
  type IceFloorMazeBoard,
  isIceFloorMazeStaticBoard,
} from "@/games/ice-floor-maze/puzzle/board";
import {
  type IceFloorMazeSlide,
  iceFloorMazeDirections,
  slideIceFloorMazePiece,
} from "@/games/ice-floor-maze/puzzle/rules";
import { createIceFloorMazeInitialState } from "@/games/ice-floor-maze/puzzle/state";

export type IceFloorMazeStopMove = Extract<
  IceFloorMazeSlide,
  { status: "slid" }
>;

/** 要素の無い盤面では駒の位置だけで状態が決まる。要素のある盤面は state-graph.ts でたどる。 */
export type IceFloorMazeStopGraph = {
  origin: number;
  stops: readonly number[];
  moveCounts: ReadonlyMap<number, number>;
  slides: ReadonlyMap<number, readonly IceFloorMazeSlide[]>;
};

function exploreIceFloorMazeStops(
  board: IceFloorMazeBoard,
  origin: number,
): IceFloorMazeStopGraph {
  if (!isIceFloorMazeStaticBoard(board)) {
    throw new RangeError(
      "Ice floor maze stop graph needs a board without changeable cells",
    );
  }

  const stops = [origin];
  const moveCounts = new Map([[origin, 0]]);
  const slides = new Map<number, readonly IceFloorMazeSlide[]>();

  for (let order = 0; order < stops.length; order += 1) {
    const stop = stops[order]!;
    const stopSlides = iceFloorMazeDirections.map((direction) =>
      slideIceFloorMazePiece(
        board,
        createIceFloorMazeInitialState(board, stop),
        direction,
      ),
    );
    slides.set(stop, stopSlides);
    for (const slide of stopSlides) {
      if (slide.status === "slid" && !moveCounts.has(slide.to)) {
        moveCounts.set(slide.to, moveCounts.get(stop)! + 1);
        stops.push(slide.to);
      }
    }
  }

  return { origin, stops, moveCounts, slides };
}

function listIceFloorMazeStopMoves(
  graph: IceFloorMazeStopGraph,
  stop: number,
): IceFloorMazeStopMove[] {
  return (graph.slides.get(stop) ?? []).filter(
    (slide): slide is IceFloorMazeStopMove => slide.status === "slid",
  );
}

export const _private = { exploreIceFloorMazeStops, listIceFloorMazeStopMoves };

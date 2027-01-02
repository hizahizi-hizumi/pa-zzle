import {
  getOutlineShapeKey,
  readOutline,
  toOutlinePolygon,
  traceOutline,
  turnOutline,
  uprightOutline,
} from "@/games/tangram/problem/generation/outline";
import { packPoint } from "@/games/tangram/problem/generation/packed-point";
import {
  pieceShapes,
  searchKinds,
} from "@/games/tangram/problem/generation/piece-shapes";
import { createPlacedPiece } from "@/games/tangram/problem/generation/placed-piece";
import type { TangramState } from "@/games/tangram/puzzle/board";
import { solvedBoards } from "@/games/tangram/puzzle/board.test-support";
import {
  formatTangramOutline,
  parseTangramOutline,
  parseTangramState,
} from "@/games/tangram/puzzle/notation";
import {
  type TangramPieceKind,
  tangramPieces,
} from "@/games/tangram/puzzle/pieces";

function placePieces(state: TangramState) {
  return state.flatMap(({ turn, flipped, position }, pieceIndex) => {
    const kind = (searchKinds as readonly TangramPieceKind[]).indexOf(
      tangramPieces[pieceIndex]!,
    );
    const shape = pieceShapes.findIndex(
      ({ kind: shapeKind, orientation }) =>
        shapeKind === kind &&
        orientation.turn === turn &&
        orientation.flipped === flipped,
    );
    return position === null
      ? []
      : [createPlacedPiece(shape, packPoint(position))];
  });
}

describe("traceOutline", () => {
  const solved = Object.entries(solvedBoards).map(
    ([name, { board, solution }]) => ({
      name,
      pieces: placePieces(solution),
      expected: getOutlineShapeKey(readOutline(board.outline)),
      cornerCount: board.outline.length,
    }),
  );

  test.each(solved)(
    "$name を埋めた7枚から、影の輪郭をたどること",
    ({ pieces, expected, cornerCount }) => {
      const outline = traceOutline(pieces)!;

      expect(outline).toHaveLength(cornerCount);
      expect(getOutlineShapeKey(outline)).toBe(expected);
    },
  );

  const unusableCases = [
    [
      "角だけでつながる",
      placePieces(parseTangramState("1 1 1 0 0 0@0,0 4@0,0")),
    ],
    ["離れている", placePieces(parseTangramState("1 1 1 0 0 0@0,0 4@9,9"))],
  ] as const;

  test.each(unusableCases)("%sピースでは null を返すこと", (_, pieces) => {
    const outline = traceOutline(pieces);

    expect(outline).toBeNull();
  });
});

describe("getOutlineShapeKey", () => {
  const outline = readOutline(solvedBoards.mixedKite.board.outline);
  const turned = [1, 3, 6].flatMap((turns) =>
    [false, true].map((flipped) => turnOutline(outline, turns, flipped)),
  );

  test("回しても裏返しても同じ値になること", () => {
    const keys = new Set([outline, ...turned].map(getOutlineShapeKey));

    expect(keys.size).toBe(1);
  });
});

describe("uprightOutline", () => {
  const standing = readOutline(parseTangramOutline("3,5 5,5 5,13 3,13"));

  test("画面に余裕をもって入る向きに回し、左上の角を原点にすること", () => {
    const upright = uprightOutline(standing);

    expect(formatTangramOutline(toOutlinePolygon(upright))).toBe(
      "0,0 8,0 8,2 0,2",
    );
  });
});

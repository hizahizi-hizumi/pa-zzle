import {
  createProblemSeededRandom,
  pickProblemValue,
} from "@/games/problem-seed";
import {
  createInitialTangramState,
  getTangramPieceShape,
  listOtherPlacedTangramPolygons,
  type TangramState,
} from "@/games/tangram/puzzle/board";
import {
  liftPiece,
  solvedBoards,
} from "@/games/tangram/puzzle/board.test-support";
import {
  subtractPoints,
  type TangramPoint,
  toDecimalPoint,
} from "@/games/tangram/puzzle/geometry";
import { parseTangramPoint } from "@/games/tangram/puzzle/notation";
import { measureTangramCoverage } from "@/games/tangram/puzzle/piece-coverage";
import {
  countTangramTurns,
  getTangramPolygonCenter,
  isTangramPieceFlippable,
  tangramPieces,
} from "@/games/tangram/puzzle/pieces";
import {
  canPlaceTangramPiece,
  isTangramSolved,
} from "@/games/tangram/puzzle/rules";

const boards = Object.entries(solvedBoards);
const [largeIndex, squareIndex] = [0, 4] as const;

describe("canPlaceTangramPiece", () => {
  const { board, solution } = solvedBoards.square;
  const onlyLarge = solution.map((piece, pieceIndex) =>
    pieceIndex === largeIndex ? piece : { ...piece, position: null },
  );
  const cases = [
    ["影の辺の途中に、角だけが触れる所", "1,0", true],
    ["置いてあるピースに、辺がそろって触れる所", "3,1", true],
    ["影の上の辺から、わずかにはみ出す所", "2,-3+2r", false],
    ["置いてあるピースに、わずかに重なる所", "3,4-2r", false],
  ] as const;

  test.each(cases)("%sを判定すること", (_, position, expected) => {
    const placeable = canPlaceTangramPiece(
      board,
      onlyLarge,
      squareIndex,
      parseTangramPoint(position),
    );

    expect(placeable).toBe(expected);
  });

  /** ピースの角を、影の角か置いてあるピースの角に合わせた、でたらめな置き方を並べる。 */
  function listRandomPlacements(name: string, count: number) {
    const { board } = solvedBoards[name as keyof typeof solvedBoards];
    const random = createProblemSeededRandom(name);
    let state = createInitialTangramState(board);
    return Array.from({ length: count }, () => {
      const pieceIndex = pickProblemValue([...tangramPieces.keys()], random);
      const kind = tangramPieces[pieceIndex]!;
      const turned: TangramState = state.with(pieceIndex, {
        turn: Math.floor(random() * countTangramTurns(kind)),
        flipped: isTangramPieceFlippable(kind) && random() < 0.5,
        position: null,
      });
      const shape = getTangramPieceShape(turned, pieceIndex);
      const position: TangramPoint = subtractPoints(
        pickProblemValue(
          [
            ...board.outline,
            ...listOtherPlacedTangramPolygons(turned, pieceIndex).flat(),
          ],
          random,
        ),
        pickProblemValue(shape, random),
      );
      const placement = { board, state: turned, pieceIndex, position };
      if (canPlaceTangramPiece(board, turned, pieceIndex, position)) {
        // 7枚とも置けなくなるまで詰まらないよう、置いたピースもときどき戻す。
        state =
          random() < 0.7
            ? turned.with(pieceIndex, { ...turned[pieceIndex]!, position })
            : createInitialTangramState(board);
      }
      return placement;
    });
  }

  test.each(boards)(
    "%s の途中の盤面で、はみ出す面積と重なる面積がどちらも 0 の置き方だけを認めること",
    (name) => {
      const placements = listRandomPlacements(name, 600);
      const judged = placements.map(({ board, state, pieceIndex, position }) =>
        canPlaceTangramPiece(board, state, pieceIndex, position),
      );

      const measured = placements.map(
        ({ board, state, pieceIndex, position }) => {
          const center = getTangramPolygonCenter(
            getTangramPieceShape(state, pieceIndex),
          );
          const { x, y } = toDecimalPoint(position);
          const { outsideArea, overlappedArea } = measureTangramCoverage(
            board,
            state,
            pieceIndex,
            { x: x + center.x, y: y + center.y },
          );
          return outsideArea < 1e-6 && overlappedArea < 1e-6;
        },
      );
      expect(new Set(judged).size).toBe(2);
      expect(judged).toEqual(measured);
    },
  );
});

describe("isTangramSolved", () => {
  test.each(boards)("%s を埋めた置き方をクリアとすること", (_, solved) => {
    const cleared = isTangramSolved(solved.board, solved.solution);

    expect(cleared).toBe(true);
  });

  const swappedCases = boards.map(
    ([name, { board, solution }]) =>
      [
        name,
        board,
        solution
          .with(0, solution[1]!)
          .with(1, solution[0]!)
          .with(5, solution[6]!)
          .with(6, solution[5]!),
      ] as const,
  );

  test.each(swappedCases)(
    "%s を、同じ形の2枚を入れ替えて埋めてもクリアとすること",
    (_, board, swapped) => {
      const cleared = isTangramSolved(board, swapped);

      expect(cleared).toBe(true);
    },
  );

  const { board, solution } = solvedBoards.cat;
  const unsolvedCases = [
    ["1枚が手元に残っている", liftPiece(solution, squareIndex)],
    [
      "2枚が同じ所に重なっている",
      solution.with(largeIndex, solution[largeIndex + 1]!),
    ],
  ] as const;

  test.each(unsolvedCases)("%s盤面をクリアとしないこと", (_, state) => {
    const cleared = isTangramSolved(board, state);

    expect(cleared).toBe(false);
  });
});

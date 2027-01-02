import {
  createInitialTangramState,
  getTangramPieceShape,
  type TangramState,
} from "@/games/tangram/puzzle/board";
import {
  liftPiece,
  solvedBoards,
} from "@/games/tangram/puzzle/board.test-support";
import {
  type DecimalPoint,
  toDecimalPoint,
} from "@/games/tangram/puzzle/geometry";
import {
  findTangramLanding,
  TANGRAM_SNAP_DISTANCE,
} from "@/games/tangram/puzzle/landing";
import { parseTangramPoint } from "@/games/tangram/puzzle/notation";
import { getTangramPolygonCenter } from "@/games/tangram/puzzle/pieces";

/** `state` の向きのピースを `position` に置いたときの中心から、`offset` だけずれた点。 */
function getCenterNear(
  state: TangramState,
  pieceIndex: number,
  position: string,
  offset: DecimalPoint = { x: 0, y: 0 },
): DecimalPoint {
  const center = getTangramPolygonCenter(
    getTangramPieceShape(state, pieceIndex),
  );
  const { x, y } = toDecimalPoint(parseTangramPoint(position));
  return { x: x + center.x + offset.x, y: y + center.y + offset.y };
}

const { board, solution } = solvedBoards.square;
const initial = createInitialTangramState(board);
const [mediumIndex, squareIndex, smallIndex] = [2, 4, 5] as const;

describe("findTangramLanding", () => {
  test("角を合わせられる所のうち、いちばん近い所を返すこと", () => {
    const landing = findTangramLanding(
      board,
      initial,
      mediumIndex,
      getCenterNear(initial, mediumIndex, "4,0", { x: -0.4, y: 0.3 }),
    );

    expect(landing).toEqual(parseTangramPoint("4,0"));
  });

  const distanceCases = [
    ["届く", TANGRAM_SNAP_DISTANCE - 0.01, parseTangramPoint("4,0")],
    ["届かない", TANGRAM_SNAP_DISTANCE + 0.01, null],
  ] as const;

  test.each(distanceCases)(
    "合わせる角までの距離が%sかどうかで、落ち着く所の有無を分けること",
    (_, distance, expected) => {
      const placed = solution.with(mediumIndex, {
        ...solution[mediumIndex]!,
        position: null,
      });
      const landing = findTangramLanding(
        board,
        placed,
        mediumIndex,
        getCenterNear(placed, mediumIndex, "4,0", { x: distance, y: 0 }),
      );

      expect(landing).toEqual(expected);
    },
  );

  test("合わせられる角が無いときは、影の辺の上でピースの辺の長さだけ離れた点に角を合わせること", () => {
    const landing = findTangramLanding(
      board,
      initial,
      squareIndex,
      getCenterNear(initial, squareIndex, "3,1", { x: -0.2, y: 0.2 }),
    );

    expect(landing).toEqual(parseTangramPoint("3,1"));
  });

  test("影の辺の途中の点がもっと近くても、角に合わせられる所を選ぶこと", () => {
    const landing = findTangramLanding(
      board,
      initial,
      mediumIndex,
      getCenterNear(initial, mediumIndex, "4,0", { x: -0.6, y: 0 }),
    );

    expect(landing).toEqual(parseTangramPoint("4,0"));
  });

  test("角も影の辺も近くに無い所では、落ち着く所が無いこと", () => {
    const landing = findTangramLanding(
      board,
      initial,
      smallIndex,
      getCenterNear(initial, smallIndex, "2,2"),
    );

    expect(landing).toBeNull();
  });

  describe("角を合わせた相手が手元へ戻り、合わせる角の無い所に残ったピースの場合", () => {
    const left = initial.with(smallIndex, solution[smallIndex]!);

    test("今置いてある所にもう一度落ち着くこと", () => {
      const landing = findTangramLanding(
        board,
        left,
        smallIndex,
        getCenterNear(left, smallIndex, "2,2", { x: 0.1, y: 0 }),
      );

      expect(landing).toEqual(solution[smallIndex]!.position);
    });
  });

  test.each(Object.entries(solvedBoards))(
    "%s のどのピースも、残りの6枚を埋めた所へずれて離しても、空いた所へ入ること",
    (_, { board: filledBoard, solution: filled }) => {
      const landings = filled.map(({ position }, pieceIndex) => {
        const lifted = liftPiece(filled, pieceIndex);
        const center = getTangramPolygonCenter(
          getTangramPieceShape(lifted, pieceIndex),
        );
        const { x, y } = toDecimalPoint(position!);
        return findTangramLanding(filledBoard, lifted, pieceIndex, {
          x: x + center.x + 0.5,
          y: y + center.y - 0.5,
        });
      });

      expect(landings).toEqual(filled.map(({ position }) => position));
    },
  );
});

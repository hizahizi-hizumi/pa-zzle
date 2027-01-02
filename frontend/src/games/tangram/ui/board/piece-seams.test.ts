import { getPlacedTangramPolygon } from "@/games/tangram/puzzle/board";
import { solvedBoards } from "@/games/tangram/puzzle/board.test-support";
import { listPieceSeams } from "@/games/tangram/ui/board/piece-seams";

describe("listPieceSeams", () => {
  const { solution } = solvedBoards.square;
  const polygons = solution.map(
    (_, pieceIndex) => getPlacedTangramPolygon(solution, pieceIndex)!,
  );

  test("触れ合う縁のうち、2枚が分け合う所だけを返すこと", () => {
    const seams = listPieceSeams([polygons[0]!, polygons[1]!]);

    expect(seams).toHaveLength(1);
    const length = Math.hypot(
      seams[0]![1].x - seams[0]![0].x,
      seams[0]![1].y - seams[0]![0].y,
    );
    expect(length).toBeCloseTo(Math.hypot(2, 2), 6);
  });

  test("埋めた影では、影の輪郭を除いた7枚の縁の半分の長さになること", () => {
    const total = listPieceSeams(polygons).reduce(
      (sum, [start, end]) => sum + Math.hypot(end.x - start.x, end.y - start.y),
      0,
    );
    const diagonal = Math.SQRT2;
    // 大きい三角形2枚・中・小2枚・正方形・平行四辺形の周りの長さの和から、4 × 4 の輪郭を引く。
    const perimeters =
      2 * (4 + 4 * diagonal) +
      (4 + 2 * diagonal) +
      2 * (2 + 2 * diagonal) +
      4 * diagonal +
      (4 + 2 * diagonal);

    expect(total).toBeCloseTo((perimeters - 16) / 2, 6);
  });
});

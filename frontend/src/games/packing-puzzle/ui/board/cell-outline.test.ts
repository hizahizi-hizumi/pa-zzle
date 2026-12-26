import {
  createCookieOutlinePath,
  createStraightOutlinePath,
} from "@/games/packing-puzzle/ui/board/cell-outline";

function toCells(rows: readonly string[]) {
  return rows.flatMap((text, row) =>
    [...text].flatMap((mark, column) =>
      mark === "o" ? [{ row, column }] : [],
    ),
  );
}

describe("createStraightOutlinePath", () => {
  test("外周の曲がり角だけを、内側へずらした点でつなぐこと", () => {
    const path = createStraightOutlinePath(toCells(["o.", "oo"]), 0.25);

    expect(path).toBe(
      "M0.25 0.25L0.75 0.25L0.75 1.25L1.75 1.25L1.75 1.75L0.25 1.75Z",
    );
  });

  test("穴の周りを、マスのある側へずらした別の輪にすること", () => {
    const path = createStraightOutlinePath(toCells(["ooo", "o.o", "ooo"]), 0.1);

    expect(path.split("M").slice(1)).toEqual([
      "0.1 0.1L2.9 0.1L2.9 2.9L0.1 2.9Z",
      expect.stringContaining("0.9 0.9"),
    ]);
  });

  test("角だけで触れるマスを、マスごとの輪に分けること", () => {
    const path = createStraightOutlinePath(toCells(["o.", ".o"]), 0.1);

    expect(path).toBe(
      "M0.1 0.1L0.9 0.1L0.9 0.9L0.1 0.9ZM1.1 1.1L1.9 1.1L1.9 1.9L1.1 1.9Z",
    );
  });
});

/** マスの境 x = 1 の近くを通る点を、なぞる向きの違う縁どうしを比べられるよう、上から並べる。 */
function listSharedEdgePoints(path: string): (readonly [number, number])[] {
  return (
    [...path.matchAll(/L(\S+?) (\S+?)(?=[LQZ])/g)]
      .map(([, x, y]) => [Number(x), Number(y)] as const)
      // 上下の端では、それぞれの形が別の向きへ曲がる。
      .filter(([x, y]) => Math.abs(x - 1) < 0.1 && y > 0.2 && y < 2.8)
      .toSorted(([, firstY], [, secondY]) => firstY - secondY)
  );
}

describe("createCookieOutlinePath", () => {
  test("隣り合う2つの形の縁を、同じ波でかみ合わせること", () => {
    const leftPath = createCookieOutlinePath(toCells(["o.", "o.", "o."]));
    const rightPath = createCookieOutlinePath(toCells([".o", ".o", ".o"]));

    const leftEdge = listSharedEdgePoints(leftPath);
    const gaps = listSharedEdgePoints(rightPath).map(([x, y], index) =>
      Math.hypot(x - leftEdge[index]![0], y - leftEdge[index]![1]),
    );

    expect(leftEdge.length).toBeGreaterThan(0);
    expect(gaps).toHaveLength(leftEdge.length);
    expect(Math.max(...gaps)).toBeLessThan(0.002);
  });

  test("曲がり角を丸みでつないで閉じること", () => {
    const path = createCookieOutlinePath(toCells(["o"]));

    expect(path.match(/Q/g)).toHaveLength(4);
    expect(path).toMatch(/Q0 0 [\d.]+ -?[\d.]+Z$/);
  });
});

import { getMistPath } from "@/games/fleet-puzzle/ui/board/mist-path";

describe("getMistPath", () => {
  const cases = [
    ["まわりが全部晴れたマスは、4つの角を丸める", [4], 4],
    ["右が霧のマスは、左の2つの角だけを丸める", [4, 5], 2],
    ["盤の隅のマスは、盤の縁に接する角を丸めない", [0], 1],
  ] as const;

  test.each(cases)("%s こと", (_, mistCells, roundedCount) => {
    const path = getMistPath(3, new Set(mistCells), mistCells[0]);
    const corners = path
      .split("Q")
      .slice(1)
      .map((segment) => segment.match(/-?[\d.]+/g)?.map(Number) ?? []);
    const [startX, startY] = path.match(/[\d.]+/g)?.map(Number) ?? [];
    // 角の丸みは、曲線の始まりと終わりが離れていることに表れる。始点と曲線の終わりが角の点と違えば丸い。
    const rounded = corners.filter(
      ([cornerX, cornerY, endX, endY]) => cornerX !== endX || cornerY !== endY,
    );

    expect(rounded).toHaveLength(roundedCount);
    expect([startX, startY]).toEqual(corners.at(-1)?.slice(2));
  });
});

import { createRoofPaths } from "@/games/nurikabe/ui/board/NurikabeBoard/NurikabeGarden/TiledWall/roof-paths";

function listSegments(path: string): string[] {
  return path.split("M").filter((segment) => segment !== "");
}

function createPaths(rows: readonly string[]) {
  const cells = rows.join("");
  return createRoofPaths(
    rows[0]?.length ?? 0,
    rows.length,
    (cellIndex) => cells[cellIndex] === "#",
  );
}

type Side = "上" | "右" | "下" | "左";

/** 3×3 の中央のマスを4つの三角形に分け、それぞれの瓦の筋を、縦（|）か横（-）かで読む。 */
function readCenterTiles(tilePath: string): Record<Side, string> {
  const tiles: Record<Side, Set<string>> = {
    上: new Set(),
    右: new Set(),
    下: new Set(),
    左: new Set(),
  };
  for (const segment of listSegments(tilePath)) {
    const [fromX = 0, fromY = 0, toX = 0, toY = 0] = segment
      .split(/[ L]/)
      .map(Number);
    const x = (fromX + toX) / 2 - 150;
    const y = (fromY + toY) / 2 - 150;
    if (Math.max(Math.abs(x), Math.abs(y)) >= 50) {
      continue;
    }
    const side =
      Math.abs(y) > Math.abs(x) ? (y < 0 ? "上" : "下") : x < 0 ? "左" : "右";
    tiles[side].add(fromX === toX ? "|" : "-");
  }
  return {
    上: [...tiles.上].join(""),
    右: [...tiles.右].join(""),
    下: [...tiles.下].join(""),
    左: [...tiles.左].join(""),
  };
}

describe("createRoofPaths", () => {
  const tileCases = [
    ["横へまっすぐ続く塀", ["...", "###", "..."], "||||"],
    ["縦へまっすぐ続く塀", [".#.", ".#.", ".#."], "----"],
    ["1マスだけの塀", ["...", ".#.", "..."], "|-|-"],
    ["左からの塀の端", ["...", "##.", "..."], "||||"],
    ["左と下へ曲がる塀", ["...", "##.", ".#."], "|--|"],
  ] as const;

  test.each(tileCases)(
    "%sで、上・右・下・左の屋根の筋を、棟から軒へ下りる向きにそろえること",
    (_, rows, expected) => {
      const { tilePath } = createPaths(rows);

      const { 上, 右, 下, 左 } = readCenterTiles(tilePath);

      expect(上 + 右 + 下 + 左).toBe(expected);
    },
  );

  test("軒の無い角の内側には、筋を置かないこと", () => {
    const { tilePath } = createPaths(["...", "##.", ".#."]);

    const innerCornerSegments = listSegments(tilePath).filter((segment) => {
      const [fromX = 0, fromY = 0, toX = 0, toY = 0] = segment
        .split(/[ L]/)
        .map(Number);
      return (
        fromX + toX > 200 &&
        fromX + toX < 300 &&
        fromY + toY > 300 &&
        fromY + toY < 400
      );
    });

    expect(innerCornerSegments).toEqual([]);
  });

  test("棟を、隣り合う塀の中央どうしでつなぐこと", () => {
    const { ridgePath } = createPaths(["##", "#."]);

    expect(listSegments(ridgePath)).toEqual([
      "50 50h0",
      "50 50l50 0",
      "50 50l0 50",
      "150 50h0",
      "150 50l-50 0",
      "50 150h0",
      "50 150l0 -50",
    ]);
  });
});

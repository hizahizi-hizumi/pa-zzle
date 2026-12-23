import { createRegionOutline } from "@/games/nurikabe/ui/board/NurikabeBoard/region-outline";

function outline(
  rows: readonly string[],
  options: Parameters<typeof createRegionOutline>[3],
): string {
  const cells = rows.join("");
  return createRegionOutline(
    rows[0]?.length ?? 0,
    rows.length,
    (cellIndex) => cells[cellIndex] === "#",
    options,
  );
}

function countLoops(path: string): number {
  return path.split("Z").length - 1;
}

describe("createRegionOutline", () => {
  const loopCases = [
    ["1つにつながった集まり", ["##.", ".#.", "..."], 1],
    ["斜めにだけ接する2つの集まり", ["#..", ".#.", "..."], 2],
    ["内側に穴がある集まり", ["###", "#.#", "###"], 2],
    ["穴が斜めのすき間で外へ通じる集まり", [".##.", "#.##", "####"], 1],
    ["何も無い", ["...", "..."], 0],
  ] as const;

  test.each(loopCases)(
    "%sを、離れた集まりと閉じた穴ごとの輪にすること",
    (_, rows, expected) => {
      const loopCount = countLoops(outline(rows, { radius: 10 }));

      expect(loopCount).toBe(expected);
    },
  );

  test("内側へ寄せる長さと角の丸みを、輪郭に当てること", () => {
    const path = outline(["#"], { inset: 9, radius: 6 });

    expect(path).toBe(
      "M85 9Q91 9 91 15L91 85Q91 91 85 91L15 91Q9 91 9 85L9 15Q9 9 15 9Z",
    );
  });

  test("盤の縁に着ける指定では、縁にある角だけを丸めないこと", () => {
    const path = outline(["#.", ".."], { radius: 6, flushToBoard: true });

    expect(path).toBe(
      "M100 0Q100 0 100 0L100 94Q100 100 94 100L0 100Q0 100 0 100L0 0Q0 0 0 0Z",
    );
  });
});

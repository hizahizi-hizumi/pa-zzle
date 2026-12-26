import {
  createDiagonalGapPath,
  createRegionOutline,
} from "@/games/nurikabe/ui/board/NurikabeBoard/region-outline";

function outline(rows: readonly string[], radius: number): string {
  const cells = rows.join("");
  return createRegionOutline(
    rows[0]?.length ?? 0,
    rows.length,
    (cellIndex) => cells[cellIndex] === "#",
    radius,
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
      const loopCount = countLoops(outline(rows, 10));

      expect(loopCount).toBe(expected);
    },
  );

  test("盤の縁にある角だけを丸めないこと", () => {
    const path = outline(["#.", ".."], 6);

    expect(path).toBe(
      "M100 0Q100 0 100 0L100 94Q100 100 94 100L0 100Q0 100 0 100L0 0Q0 0 0 0Z",
    );
  });

  test("斜めに向き合う角は、間の地が細く見えるよう丸みを抑えること", () => {
    const path = outline(["#.", ".#"], 9);

    expect(path).toContain("L100 97Q100 100 97 100");
  });
});

describe("createDiagonalGapPath", () => {
  const cases = [
    ["右下がりに角だけで接する", ["#.", ".#"], 1],
    ["左下がりに角だけで接する", [".#", "#."], 1],
    ["辺で接する", ["##", ".#"], 0],
    ["接しない", ["#.", ".."], 0],
  ] as const;

  test.each(cases)(
    "%sマスの間には、角だけで接する所の数だけ、すき間を返すこと",
    (_, rows, expected) => {
      const cells = rows.join("");

      const path = createDiagonalGapPath(
        2,
        2,
        (cellIndex) => cells[cellIndex] === "#",
        9,
      );

      expect(countLoops(path)).toBe(expected);
    },
  );
});

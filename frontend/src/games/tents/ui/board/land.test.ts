import type { TentsPlacement } from "@/games/tents/puzzle/board";
import { createTentsBoardView } from "@/games/tents/session/session";
import { listTentsLands, type TentsLand } from "@/games/tents/ui/board/land";

const placementByLetter = {
  ".": null,
  g: "grass",
  A: "tent",
  T: null,
} as const;

/** `T` は木、`g` は草、`A` はテント、`.` は空き地。 */
function listLands(rows: readonly string[]): TentsLand[] {
  const letters = rows.join("").split("") as (keyof typeof placementByLetter)[];
  const view = createTentsBoardView(
    {
      size: rows.length,
      squares: letters.map((letter) => (letter === "T" ? "tree" : "ground")),
      rowTentCounts: rows.map(() => 0),
      columnTentCounts: rows.map(() => 0),
    },
    letters.map((letter): TentsPlacement => placementByLetter[letter]),
  );
  return listTentsLands(view);
}

function listRoundedCorners(land: TentsLand | undefined): string[] {
  return Object.entries(land?.roundedCorners ?? {}).flatMap(
    ([corner, rounded]) => (rounded ? [corner] : []),
  );
}

describe("listTentsLands", () => {
  test("木と草のマスを野原に、テントと空き地のマスを空き地にすること", () => {
    const kinds = listLands(["TA", "g."]).map(({ kind }) => kind);

    expect(kinds).toEqual(["meadow", "soil", "meadow", "soil"]);
  });

  const cornerCases = [
    [
      "空き地に囲まれた野原の角を、すべて丸める",
      ["...", ".T.", "..."],
      4,
      ["topLeft", "topRight", "bottomRight", "bottomLeft"],
    ],
    [
      "野原に囲まれた空き地の角を、すべて丸める",
      ["ggg", "gAg", "ggg"],
      4,
      ["topLeft", "topRight", "bottomRight", "bottomLeft"],
    ],
    [
      "となりの野原につながる側の角を丸めない",
      ["...", ".gg", "..."],
      4,
      ["topLeft", "bottomLeft"],
    ],
    [
      "斜めの野原につながる角を丸めない",
      ["g..", ".g.", "..."],
      4,
      ["topRight", "bottomRight", "bottomLeft"],
    ],
    ["盤面の縁に接する角を丸めない", ["g..", "...", "..."], 0, ["bottomRight"]],
  ] as const;

  test.each(cornerCases)("%s こと", (_, rows, cellIndex, expected) => {
    const corners = listRoundedCorners(listLands(rows)[cellIndex]);

    expect(corners).toEqual(expected);
  });
});

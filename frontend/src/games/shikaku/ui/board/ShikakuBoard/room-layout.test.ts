import {
  parseShikakuBoard,
  type ShikakuRectangle,
} from "@/games/shikaku/puzzle/board";
import { getRoomLayout } from "@/games/shikaku/ui/board/ShikakuBoard/room-layout";

const board = parseShikakuBoard([
  "....",
  ".8..",
  "....",
  "4...",
  "..2.",
  "....",
]);

describe("getRoomLayout", () => {
  const spotCases = [
    [
      "2×2が空く部屋では、数字から遠い角の2×2",
      { top: 0, left: 0, height: 2, width: 4 },
      "large",
      { top: 0, left: 2, height: 2, width: 2 },
    ],
    [
      "2×2が空かない部屋では、1×2",
      { top: 3, left: 0, height: 2, width: 2 },
      "long",
      { top: 4, left: 0, height: 1, width: 2 },
    ],
    [
      "2マスの部屋では、数字の無い1マス",
      { top: 4, left: 2, height: 1, width: 2 },
      "small",
      { top: 4, left: 3, height: 1, width: 1 },
    ],
  ] as const satisfies readonly [string, ShikakuRectangle, string, object][];

  test.each(spotCases)("%s に家具を置くこと", (_, room, size, area) => {
    const { furniture } = getRoomLayout(board, room);

    expect(furniture).toEqual({ size, area });
  });

  const openingCases = [
    [
      "上と左右が盤の端の部屋",
      { top: 0, left: 0, height: 2, width: 4 },
      { side: "bottom", row: 1, column: 1 },
      ["top", "right", "left"],
    ],
    [
      "下が盤の端の部屋",
      { top: 4, left: 2, height: 2, width: 1 },
      { side: "top", row: 4, column: 2 },
      ["bottom"],
    ],
    [
      "数字の下に家具を置いた部屋",
      { top: 3, left: 0, height: 2, width: 2 },
      { side: "top", row: 3, column: 0 },
      ["left"],
    ],
    [
      "盤の端に接しない部屋",
      { top: 1, left: 1, height: 2, width: 2 },
      { side: "top", row: 1, column: 1 },
      [],
    ],
  ] as const;

  test.each(openingCases)(
    "%s では、家具にふさがれない内側の壁に戸を1つ、外の壁に窓を付けること",
    (_, room, door, windowSides) => {
      const layout = getRoomLayout(board, room);

      expect(layout.door).toEqual(door);
      expect(layout.windowSides).toEqual(windowSides);
    },
  );
});

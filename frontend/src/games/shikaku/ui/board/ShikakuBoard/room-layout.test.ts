import {
  parseShikakuBoard,
  type ShikakuBoard,
  type ShikakuRectangle,
} from "@/games/shikaku/puzzle/board";
import {
  findRoomDoorway,
  getHouseLayout,
  openRoomDoorways,
} from "@/games/shikaku/ui/board/ShikakuBoard/room-layout";

const board = parseShikakuBoard([
  "....",
  ".8..",
  "....",
  "4...",
  "..2.",
  "....",
]);

function getLayout(
  layoutBoard: ShikakuBoard,
  rooms: readonly ShikakuRectangle[],
  room: ShikakuRectangle,
) {
  const layout = getHouseLayout(
    layoutBoard,
    rooms,
    openRoomDoorways(layoutBoard, rooms),
    { furnished: true },
  ).rooms.get(room);
  if (!layout) {
    throw new Error("The room must be laid out");
  }
  return layout;
}

describe("getHouseLayout", () => {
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
  ] as const satisfies readonly [string, ShikakuRectangle, string, object][];

  test.each(spotCases)("%s に家具を置くこと", (_, room, size, area) => {
    const { furniture } = getLayout(board, [room], room);

    expect(furniture).toEqual({ size, area });
  });

  test("幅が1マスの部屋には、家具を置かないこと", () => {
    const room = { top: 4, left: 2, height: 1, width: 2 };

    const { furniture } = getLayout(board, [room], room);

    expect(furniture).toBeNull();
  });

  const openingCases = [
    [
      "上と左右が盤の端の部屋",
      { top: 0, left: 0, height: 2, width: 4 },
      { side: "bottom", row: 1, column: 0, hasLeaf: true },
      "top",
    ],
    [
      "幅が1マスの部屋",
      { top: 4, left: 2, height: 2, width: 1 },
      { side: "top", row: 4, column: 2, hasLeaf: false },
      null,
    ],
    [
      "盤の端に接しない部屋",
      { top: 1, left: 1, height: 2, width: 2 },
      { side: "top", row: 1, column: 2, hasLeaf: true },
      null,
    ],
  ] as const;

  test.each(openingCases)(
    "%s では、家具にふさがれない内側の壁に戸を1つ、いちばん長い外の壁に窓を付けること",
    (_, room, door, windowSide) => {
      const layout = getLayout(board, [room], room);

      expect(layout.door).toEqual(door);
      expect(layout.window?.side ?? null).toBe(windowSide);
    },
  );

  describe("隣の部屋の戸が開いている場合", () => {
    const upper = { top: 0, left: 0, height: 2, width: 4 };
    const lower = { top: 2, left: 0, height: 2, width: 3 };
    const rooms = [upper, lower];

    test("自分の戸を付けず、隣の戸の所だけ壁を空けること", () => {
      const { door, walls } = getLayout(board, rooms, lower);

      expect(door).toBeNull();
      expect(
        ["top", "left", "bottom", "right"].map(
          (side) => walls.filter((wall) => wall.side === side).length,
        ),
      ).toEqual([2, 1, 1, 1]);
    });
  });
});

describe("openRoomDoorways", () => {
  const upper = { top: 0, left: 0, height: 2, width: 4 };
  const lower = { top: 2, left: 0, height: 2, width: 3 };
  const furnishedBelow = { top: 2, left: 0, height: 2, width: 2 };

  test("隣に部屋を引いても、前からある部屋の口を動かさないこと", () => {
    const before = openRoomDoorways(board, [upper]);

    const after = openRoomDoorways(board, [upper, furnishedBelow], before);

    expect(findRoomDoorway(after, upper)).toEqual(
      findRoomDoorway(before, upper),
    );
  });

  test("口を分け合っていた隣の部屋を消しても、残った部屋の口を動かさないこと", () => {
    const before = openRoomDoorways(board, [upper, lower]);

    const after = openRoomDoorways(board, [lower], before);

    expect(findRoomDoorway(before, lower)?.isShared).toBe(true);
    expect(findRoomDoorway(after, lower)).toEqual(
      findRoomDoorway(before, lower),
    );
  });

  test("消した部屋を待ったで戻すと、前と同じ口にすること", () => {
    const before = openRoomDoorways(board, [upper, lower]);
    const removed = openRoomDoorways(board, [lower], before);

    const restored = openRoomDoorways(board, [lower, upper], removed);

    expect(findRoomDoorway(restored, upper)).toEqual(
      findRoomDoorway(before, upper),
    );
  });

  describe("部屋を1つずつ引く場合", () => {
    const enclosed = { top: 4, left: 2, height: 1, width: 2 };
    const around = [
      { top: 0, left: 0, height: 2, width: 4 },
      { top: 3, left: 0, height: 2, width: 2 },
    ];

    function openOneByOne(rooms: readonly ShikakuRectangle[]) {
      return rooms.reduce(
        (doorways, _, index) =>
          openRoomDoorways(board, rooms.slice(0, index + 1), doorways),
        openRoomDoorways(board, []),
      );
    }

    test("まとめて読み直しても、1つずつ引いたときと同じ口にすること", () => {
      const rooms = [...around, enclosed];

      const reloaded = openRoomDoorways(
        board,
        rooms.map((room) => ({ ...room })),
      );

      expect(reloaded).toEqual(openOneByOne(rooms));
    });
  });

  test("隣の部屋が開けた口は、その部屋を消しても、残った部屋の壁に残すこと", () => {
    const small = parseShikakuBoard(["2.", "2."]);
    const top = { top: 0, left: 0, height: 1, width: 2 };
    const bottom = { top: 1, left: 0, height: 1, width: 2 };
    const both = openRoomDoorways(small, [top, bottom]);
    const doorways = openRoomDoorways(small, [bottom], both);

    const { rooms } = getHouseLayout(small, [bottom], doorways, {
      furnished: true,
    });

    const upperWalls = rooms
      .get(bottom)
      ?.walls.filter(({ side }) => side === "top");
    expect(upperWalls).toHaveLength(2);
  });

  test("空いた所へ口を開けられる部屋は、前からある部屋の壁に口を開けないこと", () => {
    const wide = parseShikakuBoard(["..2", ".2."]);
    const first = { top: 0, left: 1, height: 1, width: 2 };
    const second = { top: 1, left: 0, height: 1, width: 2 };

    const doorways = openRoomDoorways(wide, [first, second]);

    expect(findRoomDoorway(doorways, second)).toMatchObject({
      side: "right",
      isShared: false,
    });
  });
});

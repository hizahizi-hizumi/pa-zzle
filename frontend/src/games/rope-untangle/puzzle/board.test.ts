import {
  assertRopeUntangleBoard,
  findRopeAtHole,
  listEmptyHoles,
  type RopeUntangleRopes,
} from "@/games/rope-untangle/puzzle/board";

const board = { holeCount: 6, pinnedHoles: [3] };
const ropes: RopeUntangleRopes = [
  { id: 0, holes: [0, 3] },
  { id: 1, holes: [5, 1] },
];

describe("assertRopeUntangleBoard", () => {
  test("片方の端だけを留めたロープのある盤を受け入れること", () => {
    const act = () => assertRopeUntangleBoard(board, ropes);

    expect(act).not.toThrow();
  });

  const invalidBoards: [string, typeof board, RopeUntangleRopes][] = [
    ["穴が無い", { holeCount: 0, pinnedHoles: [] }, []],
    ["端が盤に無い穴にある", board, [{ id: 0, holes: [3, 6] }]],
    ["端が穴の番号でない", board, [{ id: 0, holes: [3, 0.5] }]],
    [
      "1つの穴に端が2つある",
      board,
      [
        { id: 0, holes: [0, 3] },
        { id: 1, holes: [3, 1] },
      ],
    ],
    [
      "同じロープが2か所に重ねてある",
      board,
      [
        { id: 0, holes: [0, 3] },
        { id: 0, holes: [5, 1] },
      ],
    ],
    ["空いた穴が留めてある", { holeCount: 6, pinnedHoles: [2] }, ropes],
    ["同じ穴を2回留めてある", { holeCount: 6, pinnedHoles: [3, 3] }, ropes],
    ["両端を留めたロープがある", { holeCount: 6, pinnedHoles: [0, 3] }, ropes],
  ];

  test.each(invalidBoards)(
    "不正な盤を拒否すること: %s",
    (_, invalidBoard, invalidRopes) => {
      const act = () => assertRopeUntangleBoard(invalidBoard, invalidRopes);

      expect(act).toThrow(RangeError);
    },
  );
});

describe("findRopeAtHole", () => {
  const cases = [
    ["端のある穴では、そのロープ", 1, ropes[1]],
    ["空いた穴では null", 2, null],
  ] as const;

  test.each(cases)("%sを返すこと", (_, hole, expected) => {
    const rope = findRopeAtHole(ropes, hole);

    expect(rope).toEqual(expected);
  });
});

describe("listEmptyHoles", () => {
  test("どのロープの端も無い穴を、番号の順に返すこと", () => {
    const holes = listEmptyHoles(board, ropes);

    expect(holes).toEqual([2, 4]);
  });
});

import {
  _private,
  chooseShikakuRoomKind,
  SHIKAKU_ROOM_KIND_COUNT,
} from "@/games/shikaku/puzzle/rooms";

const { areShikakuRectanglesAdjacent } = _private;

const room = { top: 1, left: 1, height: 1, width: 7 };

describe("areShikakuRectanglesAdjacent", () => {
  const cases = [
    ["上の辺で接する", { top: 0, left: 7, height: 1, width: 3 }, true],
    ["左の辺で接する", { top: 0, left: 0, height: 3, width: 1 }, true],
    ["角だけで触れる", { top: 2, left: 8, height: 1, width: 1 }, false],
    ["1マス離れた", { top: 3, left: 1, height: 1, width: 7 }, false],
  ] as const;

  test.each(cases)("%s 四角を判定すること", (_, other, expected) => {
    const result = areShikakuRectanglesAdjacent(room, other);

    expect(result).toBe(expected);
  });
});

describe("chooseShikakuRoomKind", () => {
  /** `room` の上に、左から順に1マス幅の四角を並べる。 */
  function lineUpAbove(roomKinds: readonly (number | null)[]) {
    return roomKinds.map((roomKind, column) => ({
      top: 0,
      left: 1 + column,
      height: 1,
      width: 1,
      roomKind,
    }));
  }

  const everyKind = Array.from(
    { length: SHIKAKU_ROOM_KIND_COUNT },
    (_, kind) => kind,
  );
  const adjacentCases = [
    ["接する部屋が無い", [], 0],
    ["0と2の部屋に接する", [0, 2], 1],
    ["部屋でない四角に接する", [null], 0],
    ["すべての種類に接し、0だけ2つに接する", [...everyKind, 0], 1],
  ] as const;

  test.each(adjacentCases)(
    "%s 四角の部屋の種類を選ぶこと",
    (_, roomKinds, expected) => {
      const result = chooseShikakuRoomKind(lineUpAbove(roomKinds), room);

      expect(result).toBe(expected);
    },
  );

  const apartCases = [
    ["離れた所に0がある", [0], 1],
    ["離れた所に0と1が1つずつある", [0, 1], 0],
  ] as const;

  test.each(apartCases)(
    "%s ときは、少ない方の種類を選ぶこと",
    (_, roomKinds, expected) => {
      const apart = lineUpAbove(roomKinds).map((rectangle) => ({
        ...rectangle,
        top: 5,
      }));

      const result = chooseShikakuRoomKind(apart, room);

      expect(result).toBe(expected);
    },
  );
});

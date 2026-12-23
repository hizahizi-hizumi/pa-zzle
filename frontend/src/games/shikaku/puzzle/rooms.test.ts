import {
  _private,
  chooseShikakuRoomKind,
  type ShikakuRoomKind,
  shikakuRoomKinds,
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
  /** `top` の行に、左から順に1マス幅の四角を並べる。`room` には、0行目なら接し、5行目なら接しない。 */
  function lineUp(roomKinds: readonly (ShikakuRoomKind | null)[], top: number) {
    return roomKinds.map((roomKind, column) => ({
      top,
      left: 1 + column,
      height: 1,
      width: 1,
      roomKind,
    }));
  }

  const adjacentCases = [
    ["接する部屋が無い", [], "dining"],
    ["食堂と寝室に接する", ["dining", "bedroom"], "bath"],
    ["部屋でない四角に接する", [null], "dining"],
    [
      "すべての種類に接し、食堂だけ2つに接する",
      [...shikakuRoomKinds, "dining"],
      "bath",
    ],
  ] as const;

  test.each(adjacentCases)(
    "%s 四角の部屋の種類を選ぶこと",
    (_, roomKinds, expected) => {
      const result = chooseShikakuRoomKind(lineUp(roomKinds, 0), room);

      expect(result).toBe(expected);
    },
  );

  const apartCases = [
    ["離れた所に食堂がある", ["dining"], "bath"],
    ["離れた所に食堂と風呂が1つずつある", ["dining", "bath"], "dining"],
  ] as const;

  test.each(apartCases)(
    "%s ときは、少ない方の種類を選ぶこと",
    (_, roomKinds, expected) => {
      const result = chooseShikakuRoomKind(lineUp(roomKinds, 5), room);

      expect(result).toBe(expected);
    },
  );
});

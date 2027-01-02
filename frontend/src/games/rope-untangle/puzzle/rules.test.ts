import type { RopeUntangleRope } from "@/games/rope-untangle/puzzle/board";
import { parseRopeUntangleArrangement } from "@/games/rope-untangle/puzzle/board-notation";
import {
  countRopeCrossings,
  doRopesCross,
  findRopeEndBlock,
  isRopeUntangleCleared,
  isSameRopeArrangement,
  listCoveringRopeIds,
  listNewlyUntangledRopeIds,
  listUntangledRopeIds,
} from "@/games/rope-untangle/puzzle/rules";

function createRope(
  id: number,
  holes: RopeUntangleRope["holes"],
): RopeUntangleRope {
  return { id, holes };
}

describe("doRopesCross", () => {
  const cases = [
    ["端が互い違いに並ぶ", [0, 3], [2, 5], true],
    ["端の順を入れ替えても互い違いに並ぶ", [3, 0], [5, 2], true],
    ["片方の両端が、もう片方の両端の間に収まる", [0, 5], [2, 3], false],
    ["離れて並ぶ", [0, 1], [3, 4], false],
    ["穴の番号の切れ目をまたいで隣り合う", [5, 0], [2, 3], false],
  ] as const;

  test.each(cases)(
    "%s2本の重なりを見分けること",
    (_, holes, others, expected) => {
      const crosses = doRopesCross(createRope(0, holes), createRope(1, others));

      expect(crosses).toBe(expected);
    },
  );
});

describe("listCoveringRopeIds", () => {
  const { ropes } = parseRopeUntangleArrangement("10:05-27-49-13:");

  const cases = [
    ["重なって上を通るロープだけを返すこと", 0, [1, 2]],
    ["重なっていても、下を通るロープは返さないこと", 1, [2, 3]],
    ["上に何も乗っていないロープでは、何も返さないこと", 3, []],
  ] as const;

  test.each(cases)("%s", (_, index, expected) => {
    const ropeIds = listCoveringRopeIds(ropes, ropes[index]!);

    expect(ropeIds).toEqual(expected);
  });
});

describe("重なりとクリアの判定", () => {
  const cases = [
    [
      "重なりのある盤",
      parseRopeUntangleArrangement("10:05-27-49-68:").ropes,
      { crossings: 4, untangledRopeIds: [], cleared: false },
    ],
    [
      "ほどけたロープの混ざる盤",
      parseRopeUntangleArrangement("10:05-27-34-89:").ropes,
      { crossings: 1, untangledRopeIds: [2, 3], cleared: false },
    ],
    [
      "どのロープも重ならない盤",
      parseRopeUntangleArrangement("10:09-18-27-36:").ropes,
      { crossings: 0, untangledRopeIds: [0, 1, 2, 3], cleared: true },
    ],
  ] as const;

  test.each(cases)(
    "%sで、重なりの数と、ほどけたロープと、クリアかどうかを答えること",
    (_, arranged, expected) => {
      const verdict = {
        crossings: countRopeCrossings(arranged),
        untangledRopeIds: listUntangledRopeIds(arranged),
        cleared: isRopeUntangleCleared(arranged),
      };

      expect(verdict).toEqual(expected);
    },
  );
});

describe("listNewlyUntangledRopeIds", () => {
  const { ropes: before } = parseRopeUntangleArrangement("10:05-27-34-89:");
  const { ropes: after } = parseRopeUntangleArrangement("10:01-27-34-89:");

  test("重なりが無くなったロープだけを挙げ、前からほどけていたロープは入れないこと", () => {
    const ropeIds = listNewlyUntangledRopeIds(before, after);

    expect(ropeIds).toEqual([0, 1]);
  });
});

describe("findRopeEndBlock", () => {
  const { board, ropes } = parseRopeUntangleArrangement("10:05-27-49-38:3");

  const cases = [
    ["上に何も乗っていないロープの端", 8, null],
    ["空いた穴", 1, null],
    [
      "上にロープが乗っているロープの端",
      0,
      { reason: "covered", coveringRopeIds: [1, 2, 3] },
    ],
    ["上に何も乗っていないロープの、留めてある端", 3, { reason: "pinned" }],
  ] as const;

  test.each(cases)("動かせない理由を答えること: %s", (_, hole, expected) => {
    const block = findRopeEndBlock(board, ropes, hole);

    expect(block).toEqual(expected);
  });

  test("下にあるロープの留めてある端では、留めてあることだけを理由にすること", () => {
    const block = findRopeEndBlock(
      { holeCount: 10, pinnedHoles: [5] },
      ropes,
      5,
    );

    expect(block).toEqual({ reason: "pinned" });
  });
});

describe("isSameRopeArrangement", () => {
  const base = parseRopeUntangleArrangement("10:05-27-34:").ropes;
  const cases = [
    ["重ならないロープの順だけが違う盤", "10:34-05-27:", true],
    ["両端の順だけが違う盤", "10:50-72-43:", true],
    ["重なるロープの上下が違う盤", "10:27-05-34:", false],
    ["端の穴が違う盤", "10:05-28-34:", false],
    ["ロープの数が違う盤", "10:05-27-34-89:", false],
  ] as const;

  test.each(cases)("%sを見分けること", (_, text, expected) => {
    const same = isSameRopeArrangement(
      base,
      parseRopeUntangleArrangement(text).ropes,
    );

    expect(same).toBe(expected);
  });
});

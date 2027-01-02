import { createExactLength } from "@/games/tangram/puzzle/exact-length";
import {
  doEdgesMeet,
  isEdgeTurnedByEighths,
  measureEdge,
  moveAlongEdge,
  type TangramPoint,
} from "@/games/tangram/puzzle/geometry";
import {
  parseTangramOutline,
  parseTangramPoint,
} from "@/games/tangram/puzzle/notation";

function readEdge(notation: string) {
  return parseTangramOutline(notation) as [TangramPoint, TangramPoint];
}

describe("isEdgeTurnedByEighths", () => {
  const cases = [
    ["横の", readEdge("0,0 3,0"), true],
    ["縦の", readEdge("0,0 0,-1r"), true],
    ["斜めの", readEdge("0,0 1+1r,-1-1r"), true],
    ["斜めからわずかにずれた", readEdge("0,0 7,5r"), false],
    ["長さの無い", readEdge("1,1 1,1"), false],
  ] as const;

  test.each(cases)("%s辺を判定すること", (_, edge, expected) => {
    const turned = isEdgeTurnedByEighths(...edge);

    expect(turned).toBe(expected);
  });
});

describe("moveAlongEdge", () => {
  const start = parseTangramPoint("0,0");
  const cases = [
    ["横", "-3,0", createExactLength(2, 1), "-2-1r,0"],
    ["縦", "0,3", createExactLength(1, 0), "0,1"],
    ["斜め", "1,-1", createExactLength(2, 1), "1+1r,-1-1r"],
  ] as const;
  const directedCases = cases.map(
    ([name, end, length, expected]) =>
      [
        name,
        measureEdge(start, parseTangramPoint(end)).direction,
        length,
        parseTangramPoint(expected),
      ] as const,
  );

  test.each(directedCases)(
    "%sの辺の向きへ、辺に沿って測った長さだけ進むこと",
    (_, direction, length, expected) => {
      const moved = moveAlongEdge(start, direction, length);

      expect(moved).toEqual(expected);
    },
  );
});

describe("doEdgesMeet", () => {
  const cases = [
    ["途中で交わる", readEdge("0,0 4,0"), readEdge("2,-1 2,1"), true],
    ["途中に端が触れる", readEdge("0,0 4,0"), readEdge("2,0 2,2"), true],
    ["触れる手前で終わる", readEdge("0,0 4,0"), readEdge("2,3-2r 2,2"), false],
    ["1本の線の上で端が触れる", readEdge("0,0 2,2"), readEdge("2,2 4,4"), true],
    [
      "1本の線の上で離れている",
      readEdge("0,0 2,2"),
      readEdge("3,3 4,4"),
      false,
    ],
    ["平行に離れている", readEdge("0,0 4,0"), readEdge("0,1 4,1"), false],
  ] as const;

  test.each(cases)("%s辺の組を判定すること", (_, first, second, expected) => {
    const met = doEdgesMeet(first, second);

    expect(met).toBe(expected);
  });
});

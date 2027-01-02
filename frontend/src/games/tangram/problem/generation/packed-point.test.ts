import {
  packPoint,
  turnPackedPoint,
  unpackPoint,
} from "@/games/tangram/problem/generation/packed-point";
import { parseTangramPoint } from "@/games/tangram/puzzle/notation";

describe("packPoint", () => {
  const points = ["0,0", "-3+2r,5-4r", "3-2r,-5+4r", "-12,-9r"].map(
    parseTangramPoint,
  );

  test("詰めた点を元に戻せること", () => {
    const restored = points.map(packPoint).map(unpackPoint);

    expect(restored).toEqual(points);
  });

  test("詰めたまま足すと、座標ごとの和になること", () => {
    const [, first, second] = points.map(packPoint);
    const sum = unpackPoint(first! + second!);

    expect(sum).toEqual(parseTangramPoint("0,0"));
  });
});

describe("turnPackedPoint", () => {
  const point = packPoint(parseTangramPoint("2+1r,2r"));
  const cases = [
    ["右に90度回した", 2, false, "-2r,2+1r"],
    ["左右を裏返した", 0, true, "-2-1r,2r"],
    ["右に45度回した", 1, false, "-1+1r,3+1r"],
  ] as const;

  test.each(cases)("%s点を返すこと", (_, turns, flipped, expected) => {
    const turned = unpackPoint(turnPackedPoint(point, turns, flipped));

    expect(turned).toEqual(parseTangramPoint(expected));
  });
});

import {
  formatTangramOrientations,
  formatTangramOutline,
  parseTangramOrientations,
  parseTangramOutline,
  parseTangramPoint,
  parseTangramState,
} from "@/games/tangram/puzzle/notation";

describe("parseTangramPoint", () => {
  test("整数と √2 の部分を読むこと", () => {
    const point = parseTangramPoint("-1+2r,3-4r");

    expect(point).toEqual({
      x: { whole: -1, root: 2 },
      y: { whole: 3, root: -4 },
    });
  });

  test("√2 の部分だけの2桁の数を、1つの数として読むこと", () => {
    const point = parseTangramPoint("12r,-12r");

    expect(point).toEqual({
      x: { whole: 0, root: 12 },
      y: { whole: 0, root: -12 },
    });
  });

  const invalidCases = [
    ["y が無い", "1"],
    ["x が空", ",1"],
    ["小数", "1.5,0"],
    ["決めていない文字がある", "1s,0"],
  ] as const;

  test.each(invalidCases)("%s点を拒否すること", (_, notation) => {
    const act = () => parseTangramPoint(notation);

    expect(act).toThrow(RangeError);
  });
});

describe("formatTangramOutline", () => {
  const cases = [
    ["√2 の部分だけの", "1r,0 -2r,4r"],
    ["√2 の数が2桁の", "12r,-12r 3+12r,-10-12r"],
    ["整数と √2 の部分がある", "-1+2r,1+3r 3-1r,-2r"],
  ] as const;

  test.each(cases)("%s輪郭を読み、同じ記法に戻すこと", (_, notation) => {
    const formatted = formatTangramOutline(parseTangramOutline(notation));

    expect(formatted).toBe(notation);
  });
});

describe("formatTangramOrientations", () => {
  const notation = "7 0 1 3f 1 5 2";
  const orientations = parseTangramOrientations(notation);

  test("読んだ向きを、同じ記法に戻すこと", () => {
    const formatted = formatTangramOrientations(orientations);

    expect(formatted).toBe(notation);
  });
});

describe("parseTangramOrientations", () => {
  test("向きと裏返しを、ピースの順に読むこと", () => {
    const orientations = parseTangramOrientations("7 0 1 3f 1 5 2");

    expect(orientations).toEqual([
      { turn: 7, flipped: false },
      { turn: 0, flipped: false },
      { turn: 1, flipped: false },
      { turn: 3, flipped: true },
      { turn: 1, flipped: false },
      { turn: 5, flipped: false },
      { turn: 2, flipped: false },
    ]);
  });

  const invalidCases = [
    ["ピースが足りない", "0 0 0 0 0 0"],
    ["三角形の向きに無い数がある", "8 0 0 0 0 0 0"],
    ["正方形の向きに無い数がある", "0 0 0 0 2 0 0"],
    ["裏返せないピースを裏返している", "0f 0 0 0 0 0 0"],
    ["数が無い", "0 0 0 f 0 0 0"],
    ["数が2桁の", "01 0 0 0 0 0 0"],
  ] as const;

  test.each(invalidCases)("%s記法を拒否すること", (_, notation) => {
    const act = () => parseTangramOrientations(notation);

    expect(act).toThrow(RangeError);
  });
});

describe("parseTangramState", () => {
  test("位置を書いたピースだけを影の上に置くこと", () => {
    const [first, second] = parseTangramState("7@3,1r 0 1 3f 1 5 2");

    expect(first).toEqual({
      turn: 7,
      flipped: false,
      position: { x: { whole: 3, root: 0 }, y: { whole: 0, root: 1 } },
    });
    expect(second).toEqual({ turn: 0, flipped: false, position: null });
  });
});

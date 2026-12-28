import {
  formatLightsOffGrid,
  parseLightsOffGrid,
} from "@/games/lights-off/puzzle/grid-notation";

describe("parseLightsOffGrid", () => {
  test("行の並びから、盤の大きさ・穴・`#` のマスを読むこと", () => {
    const grid = parseLightsOffGrid(["#--", "-.-", "--#"]);

    expect(grid).toEqual({
      board: { size: 3, holeCellIndices: [4] },
      flags: [true, false, false, false, false, false, false, false, true],
    });
  });

  const invalidGrids = [
    ["行が無い", []],
    ["正方形でない", ["#--", "---"]],
    ["知らない文字がある", ["#-", "-x"]],
  ] as const;

  test.each(invalidGrids)("%s並びを拒否すること", (_, rows) => {
    const act = () => parseLightsOffGrid(rows);

    expect(act).toThrow("Invalid Lights Off grid");
  });
});

describe("formatLightsOffGrid", () => {
  test("読み戻すと同じになる行に書くこと", () => {
    const rows = ["#--", "-.-", "--#"];

    const formatted = formatLightsOffGrid(parseLightsOffGrid(rows));

    expect(formatted).toEqual(rows);
  });
});

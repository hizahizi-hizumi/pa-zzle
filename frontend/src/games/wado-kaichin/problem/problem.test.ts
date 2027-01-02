import {
  createWadoKaichinProblemIdentity,
  isCurrentWadoKaichinProblemIdentity,
  isWadoKaichinRecordedProblemIdentity,
  parseWadoKaichinSurroundings,
} from "@/games/wado-kaichin/problem/problem";

const surroundings = { left: "決", top: "限", right: "住", bottom: "着" };
const identity = createWadoKaichinProblemIdentity({ surroundings });

describe("parseWadoKaichinSurroundings", () => {
  test("左・上・右・下の順に4字を読むこと", () => {
    const parsed = parseWadoKaichinSurroundings("決限住着");

    expect(parsed).toEqual(surroundings);
  });

  test.each([
    ["3字の", "決限住"],
    ["5字の", "決限住着大"],
    ["漢字でない字を含む", "決限住き"],
    ["同じ漢字が2か所にある", "決限住決"],
  ])("%s文字列を拒むこと", (_, text) => {
    const act = () => parseWadoKaichinSurroundings(text);

    expect(act).toThrow(RangeError);
  });
});

describe("createWadoKaichinProblemIdentity", () => {
  test("まわりの4字と位置だけから identity を作ること", () => {
    const created = createWadoKaichinProblemIdentity({ surroundings });

    expect(created).toEqual({
      generatorVersion: "1",
      seed: "決限住着",
      conditions: {},
    });
  });
});

describe("isCurrentWadoKaichinProblemIdentity", () => {
  test.each([
    ["今の版の identity", identity, true],
    ["版の違う identity", { ...identity, generatorVersion: "0" }, false],
    ["字の足りない identity", { ...identity, seed: "決限住" }, false],
    ["条件を持つ identity", { ...identity, conditions: { size: 4 } }, false],
    ["オブジェクトでない値", "決限住着", false],
  ])("%s を判定すること", (_, value, expected) => {
    const current = isCurrentWadoKaichinProblemIdentity(value);

    expect(current).toBe(expected);
  });
});

describe("isWadoKaichinRecordedProblemIdentity", () => {
  test.each([
    [
      "前の生成器の版の identity",
      { generatorVersion: "0", seed: "old", conditions: { size: 4 } },
      true,
    ],
    [
      "今の版だが漢字を読めない identity",
      { generatorVersion: "1", seed: "old", conditions: {} },
      false,
    ],
  ])("%s を判定すること", (_, value, expected) => {
    const recorded = isWadoKaichinRecordedProblemIdentity(value);

    expect(recorded).toBe(expected);
  });
});

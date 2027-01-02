import {
  createTangramProblem,
  isCurrentTangramProblemIdentity,
  isTangramRecordedProblemIdentity,
  TANGRAM_GENERATOR_VERSION,
  type TangramProblemIdentity,
} from "@/games/tangram/problem/problem";

const identity: TangramProblemIdentity = {
  generatorVersion: TANGRAM_GENERATOR_VERSION,
  seed: "0,0 4,0 4,4 0,4",
  conditions: { initialOrientations: "0 3 5 2f 1 6 7" },
};

describe("createTangramProblem", () => {
  test("影の輪郭と、手元に並ぶ向きを読むこと", () => {
    const { outline, initialOrientations } = createTangramProblem(identity);

    expect(outline).toHaveLength(4);
    expect(initialOrientations[3]).toEqual({ turn: 2, flipped: true });
  });

  const invalidCases = [
    ["7枚より狭い影", "0,0 2,0 2,2 0,2"],
    ["角を反時計回りに並べた影", "0,0 0,4 4,4 4,0"],
    ["45度の倍数でない辺のある影", "0,0 2,0 4,8"],
    ["まっすぐな辺の途中に点のある影", "0,0 2,0 4,0 4,4 0,4"],
    ["角が同じ点に重なった影", "0,0 4,0 4,0 4,4 0,4"],
    ["隣り合わない辺が交わる影", "0,0 2,0 2,2 6,2 6,0 8,0 8,5 4,1 0,5"],
    ["角が別の辺に触れる影", "0,0 10,0 10,2 7,2 5,0 3,2 0,2"],
    ["プレイ画面の横幅に入らない影", "0,0 13,0 13,1 1,1 1,4 0,4"],
    ["プレイ画面の縦に入らない影", "0,0 4,0 4,1 1,1 1,13 0,13"],
    ["いちばん上が 0 でない影", "0,1 4,1 4,5 0,5"],
    ["いちばん左が 0 でない影", "1,0 5,0 5,4 1,4"],
    ["いちばん上の角のうち左のものから始まらない影", "4,0 4,4 0,4 0,0"],
    ["同じ長さを違う書き方で書いた影", "0,0 4+0r,0 4,4 0,4"],
  ] as const;

  test.each(invalidCases)("%sを拒否すること", (_, seed) => {
    const act = () => createTangramProblem({ ...identity, seed });

    expect(act).toThrow(RangeError);
  });
});

describe("isCurrentTangramProblemIdentity", () => {
  const cases = [
    ["今の版の identity", identity, true],
    ["別の版の identity", { ...identity, generatorVersion: "0" }, false],
    ["読めない輪郭の identity", { ...identity, seed: "0,0" }, false],
    [
      "読めない始めの向きの identity",
      { ...identity, conditions: { initialOrientations: "0" } },
      false,
    ],
    ["始めの向きの無い identity", { ...identity, conditions: {} }, false],
  ] as const;

  test.each(cases)("%sを判定すること", (_, value, expected) => {
    const current = isCurrentTangramProblemIdentity(value);

    expect(current).toBe(expected);
  });
});

describe("isTangramRecordedProblemIdentity", () => {
  const cases = [
    ["別の版の identity", { ...identity, generatorVersion: "0" }, true],
    ["今の版の読めない identity", { ...identity, seed: "0,0" }, false],
  ] as const;

  test.each(cases)("%sを記録から読めるか判定すること", (_, value, expected) => {
    const readable = isTangramRecordedProblemIdentity(value);

    expect(readable).toBe(expected);
  });
});

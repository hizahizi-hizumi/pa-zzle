import {
  isFukumenzanWorkload,
  measureFukumenzanWorkload,
} from "@/games/fukumenzan/problem/workload";

describe("measureFukumenzanWorkload", () => {
  test("文字の種類と式に書かれた文字の数を数え、場合分けの回数を添えること", () => {
    const workload = measureFukumenzanWorkload(
      { addends: ["BYK", "KTK"], result: "TKHH" },
      1,
    );

    expect(workload).toEqual({
      letterCount: 5,
      letterCellCount: 10,
      splitCount: 1,
    });
  });
});

describe("isFukumenzanWorkload", () => {
  test.each([
    [{ letterCount: 5, letterCellCount: 10, splitCount: 0 }, true],
    [{ letterCount: 11, letterCellCount: 10, splitCount: 0 }, false],
    [{ letterCount: 0, letterCellCount: 10, splitCount: 0 }, false],
    [{ letterCount: 5, letterCellCount: 10, splitCount: -1 }, false],
    [{ letterCount: 5, letterCellCount: 10 }, false],
  ])("%o を見分けること", (value, expected) => {
    const isWorkload = isFukumenzanWorkload(value);

    expect(isWorkload).toBe(expected);
  });
});

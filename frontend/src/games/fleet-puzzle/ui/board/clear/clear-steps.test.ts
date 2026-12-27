import {
  getBlankClearOffsetMs,
  getClearFinishOffsetMs,
  getClearStepCount,
  getClearStepOffsetMs,
  getShipClearSteps,
} from "@/games/fleet-puzzle/ui/board/clear/clear-steps";

describe("getClearFinishOffsetMs", () => {
  test.each([1, 4])(
    "%s 段の最後の船が揺れ始めた後に仕上げを始めること",
    (stepCount) => {
      const offset = getClearFinishOffsetMs(stepCount);

      expect(offset).toBeGreaterThan(getClearStepOffsetMs(stepCount - 1));
    },
  );
});

describe("getBlankClearOffsetMs", () => {
  test("最後に手を入れたマスから遠いほど、遅く海に変えること", () => {
    const offsets = [4, 5, 8].map((cellIndex) =>
      getBlankClearOffsetMs(3, 4, cellIndex),
    );

    expect(offsets[0]).toBe(0);
    expect(offsets).toEqual([...offsets].sort((left, right) => left - right));
    expect(new Set(offsets).size).toBe(3);
  });
});

describe("getShipClearSteps", () => {
  test("最後に手を入れたマスに近い船から、段ごとに揺らすこと", () => {
    const steps = getShipClearSteps(10, 0, [[99], [1], [55], [12]]);

    expect(steps).toEqual([3, 0, 2, 1]);
  });

  test("近くから遠くへ伸びる長い船は、遠い端より近い船を先に揺らしてから揺らすこと", () => {
    const steps = getShipClearSteps(10, 0, [[1, 2, 3, 4, 5], [33]]);

    expect(steps).toEqual([1, 0]);
  });

  test("段より多い船を、順番を保って全部の段に分けること", () => {
    const ships = Array.from({ length: 10 }, (_, column) => [column]);

    const steps = getShipClearSteps(10, 0, ships);

    expect(steps).toEqual([0, 0, 0, 1, 1, 2, 2, 2, 3, 3]);
    expect(new Set(steps).size).toBe(getClearStepCount(ships.length));
  });
});

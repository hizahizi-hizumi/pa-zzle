import {
  getClearFinishOffsetMs,
  getClearStepCount,
  getClearStepOffsetMs,
  getMistClearOffsetMs,
  getShipClearStep,
  getShipClearSteps,
} from "@/games/fleet-puzzle/ui/board/clear/clear-steps";

describe("getShipClearStep", () => {
  const cases = [
    ["段より少ない船", 3, [0, 1, 2]],
    ["段より多い船", 10, [0, 0, 0, 1, 1, 2, 2, 2, 3, 3]],
  ] as const;

  test.each(cases)(
    "%s を、順番を保って段に割り当てること",
    (_, shipCount, expected) => {
      const steps = Array.from({ length: shipCount }, (_, order) =>
        getShipClearStep(order, shipCount),
      );

      expect(steps).toEqual(expected);
      expect(new Set(steps).size).toBe(getClearStepCount(shipCount));
    },
  );
});

describe("getClearFinishOffsetMs", () => {
  test.each([1, 4])(
    "%s 段の最後の船が揺れ始めた後に仕上げを始めること",
    (stepCount) => {
      const offset = getClearFinishOffsetMs(stepCount);

      expect(offset).toBeGreaterThan(getClearStepOffsetMs(stepCount - 1));
    },
  );
});

describe("getMistClearOffsetMs", () => {
  test("最後に手を入れたマスから遠いほど、遅く晴らすこと", () => {
    const offsets = [4, 5, 8].map((cellIndex) =>
      getMistClearOffsetMs(3, 4, cellIndex),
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
});

import {
  getClearFinishOffsetMs,
  getClearStepCount,
  getClearStepOffsetMs,
  getMistPassingMs,
  getShipClearStep,
  planClear,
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

describe("planClear", () => {
  const cases = [
    ["船の少ない盤面", 3, 4, [[0], [2, 5], [6]]],
    ["近くに船の無い盤面", 10, 0, [[99], [89, 79], [97, 96], [77], [9]]],
    [
      "船の多い盤面",
      10,
      44,
      [[0, 1], [3], [9], [22], [34, 35], [58], [70], [73], [88], [97, 98]],
    ],
  ] as const;

  test.each(cases)(
    "%s で、どの船も、霧の切れ間が通り過ぎてから揺らすこと",
    (_, size, origin, ships) => {
      const { shipSteps, openingFrames } = planClear(size, origin, ships);
      const delays = ships.flatMap((ship, index) =>
        ship.map(
          (cellIndex) =>
            getClearStepOffsetMs(shipSteps[index] ?? 0) -
            getMistPassingMs(size, origin, openingFrames, cellIndex),
        ),
      );

      expect(Math.min(...delays)).toBeGreaterThanOrEqual(0);
    },
  );

  test("最後に手を入れたマスに近い船から、段ごとに揺らすこと", () => {
    const { shipSteps } = planClear(10, 0, [[99], [1], [55], [12]]);

    expect(shipSteps).toEqual([3, 0, 2, 1]);
  });

  test("最後の段までに、盤の隅まで霧の切れ間を広げること", () => {
    const { openingFrames } = planClear(6, 0, [[1], [8], [20], [35]]);

    expect(openingFrames.at(-1)).toEqual({
      offsetMs: getClearStepOffsetMs(3),
      radius: Math.hypot(5.5, 5.5),
    });
  });
});

describe("getMistPassingMs", () => {
  test("霧の切れ間の中心から遠いほど、遅く通り過ぎること", () => {
    const { openingFrames } = planClear(3, 4, [[0], [2]]);
    const offsets = [4, 5, 8].map((cellIndex) =>
      getMistPassingMs(3, 4, openingFrames, cellIndex),
    );

    expect(offsets[0]).toBe(0);
    expect(offsets).toEqual([...offsets].sort((left, right) => left - right));
    expect(new Set(offsets).size).toBe(3);
  });
});

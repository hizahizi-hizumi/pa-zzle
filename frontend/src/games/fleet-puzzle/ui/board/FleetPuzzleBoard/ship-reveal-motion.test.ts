import type { FleetPuzzleOperation } from "@/games/fleet-puzzle/play/operation";
import type { FleetPuzzleShipDecision } from "@/games/fleet-puzzle/play/ship-decision";
import { getMistClearedMs } from "@/games/fleet-puzzle/ui/board/FleetPuzzleBoard/mist-clearing";
import {
  _private,
  getShipRevealClip,
  getShipWaveDelayMs,
} from "@/games/fleet-puzzle/ui/board/FleetPuzzleBoard/ship-reveal-motion";

const { SHIP_WAVE_DELAY_MS } = _private;

describe("getShipRevealClip", () => {
  const cases = [
    [
      "横の船は、左の端から右の端まで",
      [5, 6, 7],
      "inset(0% 0% 0% 25%)",
      "inset(0% 0% 0% 100%)",
    ],
    [
      "縦の船は、上の端から下の端まで",
      [1, 5],
      "inset(0% 0% 0% 0%)",
      "inset(50% 0% 0% 0%)",
    ],
    [
      "1マスの船は、まわりから中心へ",
      [5],
      "circle(12.5% at 37.5% 37.5%)",
      "circle(0% at 37.5% 37.5%)",
    ],
  ] as const;

  test.each(cases)("%s、影の残る所を狭めること", (_, ship, from, to) => {
    const clip = getShipRevealClip(4, ship);

    expect(clip).toEqual({ from, to });
  });
});

describe("getShipWaveDelayMs", () => {
  const rowFilled: FleetPuzzleOperation = {
    id: 3,
    type: "line-filled",
    line: { axis: "row", index: 0 },
    cellIndices: [0, 3],
  };
  const decision: FleetPuzzleShipDecision = {
    id: 0,
    ships: [[1, 2]],
    operationId: 3,
  };
  const cases = [
    [
      "その行にある船は、右どなりまで晴れ終えてから",
      [1, 2],
      getMistClearedMs(3),
    ],
    [
      "その行を縦に通る船も、右どなりまで晴れ終えてから",
      [1, 5],
      getMistClearedMs(2),
    ],
    ["ほかの行の船は、待たずに", [9, 10], SHIP_WAVE_DELAY_MS],
  ] as const;

  test.each(cases)(
    "数字を押したのと同じ瞬間に決まった、%s 波を広げること",
    (_, ship, expected) => {
      const delay = getShipWaveDelayMs(4, ship, decision, rowFilled);

      expect(delay).toBe(expected);
    },
  );

  test("待ってから決まった船は、前に押した数字の霧を待たないこと", () => {
    const delay = getShipWaveDelayMs(
      4,
      [1, 2],
      { ...decision, operationId: null },
      rowFilled,
    );

    expect(delay).toBe(SHIP_WAVE_DELAY_MS);
  });
});

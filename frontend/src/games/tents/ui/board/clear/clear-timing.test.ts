import { getTentsClearStepCount } from "@/games/tents/ui/board/clear/clear-steps";
import {
  DUSK_DURATION_MS,
  getClearFinishOffsetMs,
  getClearLightOffsetMs,
  getDuskTiming,
  LIGHT_DURATION_MS,
} from "@/games/tents/ui/board/clear/clear-timing";

describe("getDuskTiming", () => {
  const cases = [
    ["画面全体", { top: 0, height: 800 }, 0, 1],
    [
      "画面の上から4分の1に始まる、画面の半分の高さの盤面",
      { top: 200, height: 400 },
      0.25,
      0.5,
    ],
  ] as const;

  test.each(cases)(
    "%s を、同じ速さで降りる縁が通る間に暮れさせること",
    (_, rect, delayRatio, durationRatio) => {
      const timing = getDuskTiming(rect, 800);

      expect(timing.delay).toBeCloseTo(DUSK_DURATION_MS * delayRatio);
      expect(timing.duration).toBeCloseTo(DUSK_DURATION_MS * durationRatio);
    },
  );
});

describe("getClearFinishOffsetMs", () => {
  test.each([1, 3, 7, 15, 20])(
    "テント %i 張りの、最後の灯りが組の木まで届いてから仕上げを始めること",
    (tentCount) => {
      const steps = getTentsClearStepCount(tentCount);
      const lastStepLightCount =
        tentCount - Math.ceil(((steps - 1) * tentCount) / steps);
      const lastLightEndMs =
        getClearLightOffsetMs({
          step: steps - 1,
          orderInStep: lastStepLightCount - 1,
        }) + LIGHT_DURATION_MS;

      const finishMs = getClearFinishOffsetMs(tentCount);

      expect(finishMs).toBe(lastLightEndMs);
    },
  );
});

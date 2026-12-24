import { getTentsClearStepCount } from "@/games/tents/ui/board/clear/clear-steps";
import {
  getClearFinishOffsetMs,
  getClearLightOffsetMs,
  LIGHT_DURATION_MS,
} from "@/games/tents/ui/board/clear/clear-timing";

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

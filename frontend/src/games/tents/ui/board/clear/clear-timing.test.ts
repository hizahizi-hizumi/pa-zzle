import { getTentsClearStepCount } from "@/games/tents/ui/board/clear/clear-steps";
import {
  getClearFinishOffsetMs,
  getClearPairOffsetMs,
  PAIR_DURATION_MS,
} from "@/games/tents/ui/board/clear/clear-timing";

describe("getClearFinishOffsetMs", () => {
  test.each([1, 3, 7, 15, 20])(
    "テント %i 張りの、最後の組が動き終えてから仕上げを始めること",
    (tentCount) => {
      const steps = getTentsClearStepCount(tentCount);
      const lastStepPairCount =
        tentCount - Math.ceil(((steps - 1) * tentCount) / steps);
      const lastPairEndMs =
        getClearPairOffsetMs({
          step: steps - 1,
          orderInStep: lastStepPairCount - 1,
        }) + PAIR_DURATION_MS;

      const finishMs = getClearFinishOffsetMs(tentCount);

      expect(finishMs).toBe(lastPairEndMs);
    },
  );
});

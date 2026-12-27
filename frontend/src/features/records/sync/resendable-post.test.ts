import { createResendablePost } from "@/features/records/sync/resendable-post";
import type { SyncReply } from "@/features/records/sync/sync-transport";

const request = {
  ownerUserId: null,
  records: [],
  attempts: [],
  cursor: { records: 0, attempts: 0 },
};

describe("createResendablePost", () => {
  let resendable: ReturnType<typeof createResendablePost>;

  /** 返事の来ない要求を始め、やめられるまでの時間を返す。 */
  async function measureWaitMs(): Promise<number> {
    const startedAt = performance.now();
    const reply = resendable.post(request);
    resendable.giveUpIfStalled();
    await vi.advanceTimersToNextTimerAsync();
    await reply;
    return performance.now() - startedAt;
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
    resendable = createResendablePost(
      (_request, { cancelSignal }) =>
        new Promise<SyncReply>((resolve) => {
          cancelSignal.addEventListener("abort", () =>
            resolve({ kind: "unreachable" }),
          );
        }),
    );
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe("要求を10秒より長く待っている場合", () => {
    let reply: Promise<SyncReply>;

    beforeEach(async () => {
      reply = resendable.post(request);
      await vi.advanceTimersByTimeAsync(15_000);
    });

    test("すぐにやめ、届かなかったものとすること", async () => {
      resendable.giveUpIfStalled();
      await vi.advanceTimersByTimeAsync(0);
      const settled = await reply;

      expect(settled).toEqual({ kind: "unreachable" });
    });
  });

  test("要求を始めてから10秒でやめ、やめるたびに次は2倍待つこと", async () => {
    const waits = [
      await measureWaitMs(),
      await measureWaitMs(),
      await measureWaitMs(),
    ];

    expect(waits).toEqual([10_000, 20_000, 40_000]);
  });

  describe("やめた後に、待つ時間を元へ戻した場合", () => {
    beforeEach(async () => {
      await measureWaitMs();
      resendable.resetPatience();
    });

    test("次は10秒でやめること", async () => {
      const waitMs = await measureWaitMs();

      expect(waitMs).toBe(10_000);
    });
  });
});

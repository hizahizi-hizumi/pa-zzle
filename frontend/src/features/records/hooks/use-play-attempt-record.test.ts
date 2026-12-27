import { act, cleanup, renderHook } from "@testing-library/react";
import { StrictMode } from "react";

import { getClientId } from "@/features/records/client-id";
import { usePlayAttemptRecord } from "@/features/records/hooks/use-play-attempt-record";
import {
  abandonPlayAttempt,
  readPlayAttempts,
} from "@/features/records/play-attempt-storage";
import { enterPlay } from "@/features/records/play-presence-storage";

type HookProps = {
  startedAt: number;
  finished: boolean;
  moveCount: number;
};

const start = { difficulty: "3", problemIdentity: { seed: "a" } };

function createAttempt(startedAt: number) {
  return { gameId: "test-game", startedAt, start, abandonment: null };
}

function createSavedAttempt(startedAt: number, updatedAt: number) {
  return {
    ...createAttempt(startedAt),
    updatedAt,
    context: {
      clientId: getClientId(),
      appRevision: null,
      awayMs: 0,
      howToPlayMs: 0,
    },
  };
}

type AttemptHook = ReturnType<typeof renderAttemptHook>;

function renderAttemptHook(initialProps: HookProps) {
  return renderHook(
    ({ startedAt, finished, moveCount }: HookProps) =>
      usePlayAttemptRecord({
        gameId: "test-game",
        startedAt,
        start,
        finished,
        getProgress(abandonedAt) {
          return { moveCount, elapsedMs: abandonedAt - startedAt };
        },
      }),
    { initialProps, wrapper: StrictMode },
  );
}

async function flushAbandonment() {
  await act(async () => {});
}

beforeEach(() => {
  window.localStorage.clear();
  vi.spyOn(Date, "now").mockReturnValue(9_000);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("プレイを進めた場合", () => {
  let hook: AttemptHook;

  beforeEach(() => {
    hook = renderAttemptHook({
      startedAt: 1_000,
      finished: false,
      moveCount: 0,
    });
    hook.rerender({ startedAt: 1_000, finished: false, moveCount: 3 });
  });

  test("始めたプレイを1件だけ記録し、StrictMode の張り直しを離脱にしないこと", async () => {
    await flushAbandonment();
    const attempts = readPlayAttempts();

    expect(attempts).toEqual([createSavedAttempt(1_000, 9_000)]);
  });

  test("ページを離れると、その時点の進み具合を離脱として記録すること", () => {
    window.dispatchEvent(new PageTransitionEvent("pagehide"));
    const abandonment = readPlayAttempts()[0]?.abandonment;

    expect(abandonment).toEqual({
      abandonedAt: 9_000,
      progress: { moveCount: 3, elapsedMs: 8_000 },
    });
  });

  test("bfcacheへ退避するだけでは離脱として記録しないこと", () => {
    window.dispatchEvent(
      new PageTransitionEvent("pagehide", { persisted: true }),
    );
    const abandonment = readPlayAttempts()[0]?.abandonment;

    expect(abandonment).toBeNull();
  });

  test("bfcache復帰で既存の離脱記録を解除し、同じ挑戦を維持すること", () => {
    abandonPlayAttempt(createAttempt(1_000), {
      abandonedAt: 9_000,
      progress: { moveCount: 3, elapsedMs: 8_000 },
    });
    window.dispatchEvent(
      new PageTransitionEvent("pageshow", { persisted: true }),
    );
    const attempts = readPlayAttempts();

    expect(attempts).toEqual([createSavedAttempt(1_000, 9_002)]);
  });

  test("通常のpageshowでは離脱を解除しないこと", () => {
    const abandonment = {
      abandonedAt: 9_000,
      progress: { moveCount: 3, elapsedMs: 8_000 },
    };
    abandonPlayAttempt(createAttempt(1_000), abandonment);
    window.dispatchEvent(new PageTransitionEvent("pageshow"));
    const attempts = readPlayAttempts();

    expect(attempts[0]?.abandonment).toEqual(abandonment);
  });

  test("プレイ画面を離れると、その時点の進み具合を離脱として記録すること", async () => {
    hook.unmount();
    await flushAbandonment();
    const abandonment = readPlayAttempts()[0]?.abandonment;

    expect(abandonment?.progress).toEqual({ moveCount: 3, elapsedMs: 8_000 });
  });

  test("別のプレイに置き換えると、前のプレイの進み具合で離脱を記録し次のプレイを始めること", async () => {
    hook.rerender({ startedAt: 2_000, finished: false, moveCount: 0 });
    await flushAbandonment();
    const [previous, next] = readPlayAttempts();

    expect(previous?.abandonment?.progress).toEqual({
      moveCount: 3,
      elapsedMs: 8_000,
    });
    expect(next).toEqual(createSavedAttempt(2_000, 9_000));
  });
});

describe("途中で離れたプレイへ戻った場合", () => {
  let hook: AttemptHook;

  beforeEach(() => {
    const now = vi.mocked(Date.now).mockReturnValue(1_000);
    const leavePlay = enterPlay({ gameId: "test-game", startedAt: 1_000 });
    now.mockReturnValue(9_000);
    leavePlay();
    now.mockReturnValue(12_000);
    hook = renderAttemptHook({
      startedAt: 1_000,
      finished: false,
      moveCount: 0,
    });
    now.mockReturnValue(14_000);
  });

  test("プレイ画面を離れると、それまでに離れていた時間を離脱に添えること", async () => {
    hook.unmount();
    await flushAbandonment();
    const context = readPlayAttempts()[0]?.context;

    expect(context).toMatchObject({ awayMs: 3_000, howToPlayMs: 0 });
  });
});

describe("解き終えた場合", () => {
  let hook: AttemptHook;

  beforeEach(() => {
    hook = renderAttemptHook({
      startedAt: 1_000,
      finished: false,
      moveCount: 0,
    });
    hook.rerender({ startedAt: 1_000, finished: true, moveCount: 5 });
  });

  test("完了後にbfcache復帰しても未完了の試行を増やさないこと", () => {
    window.dispatchEvent(
      new PageTransitionEvent("pageshow", { persisted: true }),
    );
    const attempts = readPlayAttempts();

    expect(attempts).toEqual([createSavedAttempt(1_000, 9_000)]);
  });

  test("プレイ画面を離れても離脱にしないこと", async () => {
    hook.unmount();
    await flushAbandonment();
    const abandonment = readPlayAttempts()[0]?.abandonment;

    expect(abandonment).toBeNull();
  });
});

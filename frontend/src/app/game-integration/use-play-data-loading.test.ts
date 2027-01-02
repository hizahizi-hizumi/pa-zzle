import { act, cleanup, renderHook, waitFor } from "@testing-library/react";

import { usePlayDataLoading } from "@/app/game-integration/use-play-data-loading";

// 読み込みの失敗と読み込み直しは loadable-json のテストが確かめるので、ここでは読み込みの結果をフックの状態へつなぐことを見る。
const data = {
  isLoaded: vi.fn<() => boolean>(),
  load: vi.fn<() => Promise<void>>(),
};

afterEach(() => {
  cleanup();
  data.isLoaded.mockReset();
  data.load.mockReset();
});

describe("usePlayDataLoading", () => {
  let result: { current: ReturnType<typeof usePlayDataLoading> };

  describe("読み込んでいないデータを読み込める場合", () => {
    beforeEach(() => {
      data.isLoaded.mockReturnValue(false);
      data.load.mockResolvedValue();
      ({ result } = renderHook(() => usePlayDataLoading(data)));
    });

    test("読み込み終えるまで読み込み中を返すこと", () => {
      const status = result.current.status;

      expect(status).toBe("loading");
    });

    test("読み込み終えると読み込み済みを返すこと", async () => {
      await waitFor(() => expect(result.current.status).not.toBe("loading"));
      const status = result.current.status;

      expect(status).toBe("loaded");
    });
  });

  describe("読み込んでいないデータを読み込めない場合", () => {
    beforeEach(() => {
      data.isLoaded.mockReturnValue(false);
      data.load.mockRejectedValue(new TypeError("Failed to fetch"));
      ({ result } = renderHook(() => usePlayDataLoading(data)));
    });

    test("失敗を返すこと", async () => {
      await waitFor(() => expect(result.current.status).not.toBe("loading"));
      const status = result.current.status;

      expect(status).toBe("failed");
    });

    describe("後で読み込めるようになった場合", () => {
      beforeEach(async () => {
        await waitFor(() => expect(result.current.status).toBe("failed"));
        data.load.mockResolvedValue();
      });

      test("通信が戻ると、読み込み直すこと", async () => {
        await act(async () => {
          window.dispatchEvent(new Event("online"));
        });
        const { status } = result.current;

        expect(status).toBe("loaded");
      });
    });
  });

  describe("始めの描画の後に、先読みが終わった場合", () => {
    beforeEach(() => {
      data.isLoaded.mockReturnValueOnce(false).mockReturnValue(true);
      data.load.mockResolvedValue();
      ({ result } = renderHook(() => usePlayDataLoading(data)));
    });

    test("読み込み済みを返すこと", async () => {
      await waitFor(() => expect(result.current.status).not.toBe("loading"));
      const status = result.current.status;

      expect(status).toBe("loaded");
    });
  });

  describe("データを読み込み済みの場合", () => {
    beforeEach(() => {
      data.isLoaded.mockReturnValue(true);
      ({ result } = renderHook(() => usePlayDataLoading(data)));
    });

    test("読み込まずに読み込み済みを返すこと", () => {
      const status = result.current.status;

      expect(status).toBe("loaded");
      expect(data.load).not.toHaveBeenCalled();
    });
  });
});

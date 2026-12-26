import { act, cleanup, renderHook, waitFor } from "@testing-library/react";

import { useTsumeShogiProblemPool } from "@/games/tsume-shogi/play/use-tsume-shogi-problem-pool";
import {
  isTsumeShogiProblemPoolLoaded,
  loadTsumeShogiProblemPool,
} from "@/games/tsume-shogi/problem/problem-pool";

// 読み込みの失敗と読み込み直しは problem-pool のテストが確かめるので、ここでは読み込みの結果をフックの状態へつなぐことを見る。
vi.mock("@/games/tsume-shogi/problem/problem-pool", () => ({
  isTsumeShogiProblemPoolLoaded: vi.fn(),
  loadTsumeShogiProblemPool: vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.mocked(isTsumeShogiProblemPoolLoaded).mockReset();
  vi.mocked(loadTsumeShogiProblemPool).mockReset();
});

describe("useTsumeShogiProblemPool", () => {
  let result: { current: ReturnType<typeof useTsumeShogiProblemPool> };

  describe("読み込んでいない問題集を読み込める場合", () => {
    beforeEach(() => {
      vi.mocked(isTsumeShogiProblemPoolLoaded).mockReturnValue(false);
      vi.mocked(loadTsumeShogiProblemPool).mockResolvedValue();
      ({ result } = renderHook(() => useTsumeShogiProblemPool()));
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

  describe("読み込んでいない問題集を読み込めない場合", () => {
    beforeEach(() => {
      vi.mocked(isTsumeShogiProblemPoolLoaded).mockReturnValue(false);
      vi.mocked(loadTsumeShogiProblemPool).mockRejectedValue(
        new TypeError("Failed to fetch"),
      );
      ({ result } = renderHook(() => useTsumeShogiProblemPool()));
    });

    test("失敗を返すこと", async () => {
      await waitFor(() => expect(result.current.status).not.toBe("loading"));
      const status = result.current.status;

      expect(status).toBe("failed");
    });

    describe("後で読み込めるようになった場合", () => {
      beforeEach(async () => {
        await waitFor(() => expect(result.current.status).toBe("failed"));
        vi.mocked(loadTsumeShogiProblemPool).mockResolvedValue();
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

  describe("問題集を読み込み済みの場合", () => {
    beforeEach(() => {
      vi.mocked(isTsumeShogiProblemPoolLoaded).mockReturnValue(true);
      ({ result } = renderHook(() => useTsumeShogiProblemPool()));
    });

    test("読み込まずに読み込み済みを返すこと", () => {
      const status = result.current.status;

      expect(status).toBe("loaded");
      expect(loadTsumeShogiProblemPool).not.toHaveBeenCalled();
    });
  });
});

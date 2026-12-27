import type { ProblemId } from "@pa-zzle/shared/problem-id";
import {
  cleanup,
  type RenderHookResult,
  renderHook,
} from "@testing-library/react";
import { useRequestedProblem } from "@/app/game-integration/requested-problem";

type TestProblem = { problemId: ProblemId };
type RequestedProblemProps = { problemId: ProblemId };

afterEach(cleanup);

describe("useRequestedProblem", () => {
  describe("問題集にある問題の場合", () => {
    const restoreProblem = vi.fn(
      (_difficulty: "1", problemId: ProblemId): TestProblem | null => ({
        problemId,
      }),
    );
    let rendered: RenderHookResult<TestProblem, RequestedProblemProps>;

    beforeEach(() => {
      restoreProblem.mockClear();
      rendered = renderHook(
        ({ problemId }: RequestedProblemProps) =>
          useRequestedProblem(restoreProblem, "1", problemId),
        { initialProps: { problemId: "first" } },
      );
    });

    test("同じ問題を描き直しても復元し直さないこと", () => {
      rendered.rerender({ problemId: "first" });

      expect(restoreProblem).toHaveBeenCalledTimes(1);
    });

    test("別の問題へ替わるとその問題を復元すること", () => {
      rendered.rerender({ problemId: "second" });
      const restored = rendered.result.current;

      expect(restored).toEqual({ problemId: "second" });
    });
  });

  describe("問題集に無い問題の場合", () => {
    beforeEach(() => {
      vi.spyOn(console, "error").mockImplementation(() => {});
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    test("復元できないことを例外で知らせること", () => {
      const act = () =>
        renderHook(() => useRequestedProblem(() => null, "1", "missing"));

      expect(act).toThrow("指定された問題を復元できません");
    });
  });
});

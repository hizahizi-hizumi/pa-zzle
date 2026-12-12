import { act, cleanup, renderHook } from "@testing-library/react";

import { VIOLATION_MARK_DELAY_MS } from "@/games/takuzu/ui/board/violation-mark-timing";
import {
  createTakuzuExampleBoard,
  type TakuzuExampleBoard,
  type TakuzuExampleVerdict,
} from "@/games/takuzu/ui/TakuzuHowToPlayDialog/example-board";
import { useShownVerdict } from "@/games/takuzu/ui/TakuzuHowToPlayDialog/TouchableRuleExample/use-shown-verdict";

type ShownVerdictProps = {
  example: TakuzuExampleBoard;
  verdict: TakuzuExampleVerdict;
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("useShownVerdict", () => {
  describe("反していない姿を出している場合", () => {
    const initial = createTakuzuExampleBoard({ rows: ["bba"] });
    const disallowed = createTakuzuExampleBoard({ rows: ["bbb"] });
    const allowed = createTakuzuExampleBoard({ rows: ["bb."] });
    let rerender: (props: ShownVerdictProps) => void;
    let result: { current: ReturnType<typeof useShownVerdict> };

    beforeEach(() => {
      ({ rerender, result } = renderHook<
        ReturnType<typeof useShownVerdict>,
        ShownVerdictProps
      >(({ example, verdict }) => useShownVerdict(example, verdict), {
        initialProps: { example: initial, verdict: "allowed" },
      }));
    });

    describe("待つ間に反した姿に替わった場合", () => {
      beforeEach(() => {
        rerender({ example: disallowed, verdict: "disallowed" });
      });

      test("反していない姿に替わると、待つ時間が過ぎても ✕ を出さずに新しい姿を出すこと", () => {
        rerender({ example: allowed, verdict: "allowed" });
        act(() => {
          vi.advanceTimersByTime(VIOLATION_MARK_DELAY_MS);
        });
        const shown = result.current;

        expect(shown).toEqual({ example: allowed, verdict: "allowed" });
      });
    });
  });
});

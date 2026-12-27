import { cleanup, renderHook } from "@testing-library/react";

import { parsePearlLoopThreads } from "@/games/pearl-loop/puzzle/thread-notation";
import { useThreadErased } from "@/games/pearl-loop/ui/board/PearlLoopBoard/use-thread-erased";

const short = parsePearlLoopThreads(["╶╴・"]);
const long = parsePearlLoopThreads(["╶─╴"]);

describe("useThreadErased", () => {
  afterEach(cleanup);

  test.each([
    ["糸を足した", short, long, false],
    ["糸を消した", long, short, true],
    ["糸を×に変えた", long, short.with(1, "cross"), true],
    ["空白に×を付けた", short, short.with(1, "cross"), false],
  ])("%s 盤面で、糸が消えたかを返すこと", (_, before, after, expected) => {
    const { result, rerender } = renderHook(useThreadErased, {
      initialProps: before,
    });
    rerender(after);

    expect(result.current).toBe(expected);
  });
});

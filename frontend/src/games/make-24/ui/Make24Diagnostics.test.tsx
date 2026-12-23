import { cleanup, render, screen } from "@testing-library/react";

import { createMake24DiagnosticSnapshot } from "@/games/make-24/diagnostics";
import { createMake24ProblemIdentity } from "@/games/make-24/problem/problem";
import { Make24Diagnostics } from "@/games/make-24/ui/Make24Diagnostics";

const snapshot = createMake24DiagnosticSnapshot({
  difficulty: "5",
  problemIdentity: createMake24ProblemIdentity({ numbers: [2, 2, 6, 13] }),
  buildRevision: "abcdef1234567890",
});

afterEach(cleanup);

describe("Make24Diagnostics", () => {
  beforeEach(() => {
    render(<Make24Diagnostics snapshot={snapshot} onClose={vi.fn()} />);
  });

  test("診断値を共通ダイアログへ表示すること", () => {
    const level = screen.getByText("レベル 5");
    const seed = screen.getByText("2.2.6.13");

    expect(level).toBeTruthy();
    expect(seed).toBeTruthy();
  });
});

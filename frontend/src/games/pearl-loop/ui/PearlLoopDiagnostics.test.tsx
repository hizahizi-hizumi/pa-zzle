import { cleanup, render, screen } from "@testing-library/react";

import type { PearlLoopDiagnosticSnapshot } from "@/games/pearl-loop/diagnostics";
import { PearlLoopDiagnostics } from "@/games/pearl-loop/ui/PearlLoopDiagnostics";

const snapshot: PearlLoopDiagnosticSnapshot = {
  formatVersion: 1,
  game: "pearl-loop",
  difficulty: "5",
  problemIdentity: {
    generatorVersion: "1",
    seed: "50107549",
    conditions: { columns: 8, rows: 10 },
  },
  buildRevision: "abcdef1234567890",
};

afterEach(cleanup);

describe("PearlLoopDiagnostics", () => {
  beforeEach(() => {
    render(<PearlLoopDiagnostics snapshot={snapshot} onClose={vi.fn()} />);
  });

  test("レベルと候補番号と生成条件を表示すること", () => {
    const shown = ["レベル 5", "50107549", "10行×8列"].map((text) =>
      screen.queryByText(text),
    );

    expect(shown).not.toContain(null);
  });
});

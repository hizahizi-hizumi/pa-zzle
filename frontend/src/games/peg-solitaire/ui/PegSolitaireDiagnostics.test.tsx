import { cleanup, render, screen } from "@testing-library/react";

import type { PegSolitaireDiagnosticSnapshot } from "@/games/peg-solitaire/diagnostics";
import { PegSolitaireDiagnostics } from "@/games/peg-solitaire/ui/PegSolitaireDiagnostics";

const snapshot: PegSolitaireDiagnosticSnapshot = {
  formatVersion: 1,
  game: "peg-solitaire",
  difficulty: "4",
  problemIdentity: {
    generatorVersion: "1",
    seed: "..##",
    conditions: { pegCount: 10 },
  },
  buildRevision: "abcdef1234567890",
};

afterEach(cleanup);

describe("PegSolitaireDiagnostics", () => {
  beforeEach(() => {
    render(<PegSolitaireDiagnostics snapshot={snapshot} onClose={vi.fn()} />);
  });

  test("ペグソリティア固有の診断値を共通ダイアログへ表示すること", () => {
    const difficulty = screen.getByText("レベル 4");
    const seed = screen.getByText("..##");
    const conditions = screen.getByText("ペグ 10個");

    expect(difficulty).toBeTruthy();
    expect(seed).toBeTruthy();
    expect(conditions).toBeTruthy();
  });
});

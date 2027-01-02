import { cleanup, render, screen } from "@testing-library/react";

import type { PipePuzzleDiagnosticSnapshot } from "@/games/pipe-puzzle/diagnostics";
import { PipePuzzleDiagnostics } from "@/games/pipe-puzzle/ui/PipePuzzleDiagnostics";

const snapshot: PipePuzzleDiagnosticSnapshot = {
  formatVersion: 1,
  game: "pipe-puzzle",
  difficulty: "4",
  problemIdentity: {
    generatorVersion: "1",
    seed: "127",
    conditions: { difficulty: "4", columns: 7, rows: 9 },
  },
  buildRevision: "abcdef1234567890",
};

afterEach(cleanup);

describe("PipePuzzleDiagnostics", () => {
  beforeEach(() => {
    render(<PipePuzzleDiagnostics snapshot={snapshot} onClose={vi.fn()} />);
  });

  test("パイプパズル固有の診断値を共通ダイアログへ表示すること", () => {
    const difficulty = screen.getByText("レベル 4");
    const seed = screen.getByText("127");
    const conditions = screen.getByText("9行×7列");

    expect(difficulty).toBeTruthy();
    expect(seed).toBeTruthy();
    expect(conditions).toBeTruthy();
  });
});

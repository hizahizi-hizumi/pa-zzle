import { cleanup, render, screen } from "@testing-library/react";

import type { TsumeReversiDiagnosticSnapshot } from "@/games/tsume-reversi/diagnostics";
import { TsumeReversiDiagnostics } from "@/games/tsume-reversi/ui/TsumeReversiDiagnostics";

const notation = "BW.B../BBWW../BBWW.W/BBBBW./BBBBW./BBBBB.";
const snapshot: TsumeReversiDiagnosticSnapshot = {
  formatVersion: 1,
  game: "tsume-reversi",
  difficulty: "3",
  problemIdentity: {
    generatorVersion: "1",
    seed: notation,
    conditions: { emptyCount: 9 },
  },
  buildRevision: "abcdef1234567890",
};

afterEach(cleanup);

describe("TsumeReversiDiagnostics", () => {
  beforeEach(() => {
    render(<TsumeReversiDiagnostics snapshot={snapshot} onClose={vi.fn()} />);
  });

  test("詰めリバーシ固有の診断値を共通ダイアログへ表示すること", () => {
    const difficulty = screen.getByText("レベル 3");
    const seed = screen.getByText(notation);
    const conditions = screen.getByText("空いているマス 9");

    expect(difficulty).toBeTruthy();
    expect(seed).toBeTruthy();
    expect(conditions).toBeTruthy();
  });
});

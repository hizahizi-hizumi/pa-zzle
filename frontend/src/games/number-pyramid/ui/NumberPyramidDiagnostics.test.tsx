import { cleanup, render, screen } from "@testing-library/react";

import type { NumberPyramidDiagnosticSnapshot } from "@/games/number-pyramid/diagnostics";
import { NumberPyramidDiagnostics } from "@/games/number-pyramid/ui/NumberPyramidDiagnostics";

const snapshot: NumberPyramidDiagnosticSnapshot = {
  formatVersion: 1,
  game: "number-pyramid",
  difficulty: "4",
  problemIdentity: {
    generatorVersion: "1",
    seed: "795832:5,14,15,20",
    conditions: { baseSize: 6, clueCount: 4 },
  },
  buildRevision: "abcdef1234567890",
};

afterEach(cleanup);

describe("NumberPyramidDiagnostics", () => {
  beforeEach(() => {
    render(<NumberPyramidDiagnostics snapshot={snapshot} onClose={vi.fn()} />);
  });

  test("数字ピラミッド固有の診断値を共通ダイアログへ表示すること", () => {
    const difficulty = screen.getByText("レベル 4");
    const seed = screen.getByText("795832:5,14,15,20");
    const conditions = screen.getByText("下の段 6マス / 最初の数 4個");

    expect(difficulty).toBeTruthy();
    expect(seed).toBeTruthy();
    expect(conditions).toBeTruthy();
  });
});

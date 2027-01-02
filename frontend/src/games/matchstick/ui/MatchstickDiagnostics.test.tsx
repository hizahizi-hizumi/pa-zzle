import { cleanup, render, screen } from "@testing-library/react";

import type { MatchstickDiagnosticSnapshot } from "@/games/matchstick/diagnostics";
import { MatchstickDiagnostics } from "@/games/matchstick/ui/MatchstickDiagnostics";

const snapshot: MatchstickDiagnosticSnapshot = {
  formatVersion: 1,
  game: "matchstick",
  difficulty: "4",
  problemIdentity: {
    generatorVersion: "1",
    seed: "12-16=7",
    conditions: { moveLimit: 2 },
  },
  buildRevision: "abcdef1234567890",
};

afterEach(cleanup);

describe("MatchstickDiagnostics", () => {
  beforeEach(() => {
    render(<MatchstickDiagnostics snapshot={snapshot} onClose={vi.fn()} />);
  });

  test("マッチ棒パズル固有の診断値を共通ダイアログへ表示すること", () => {
    const difficulty = screen.getByText("レベル 4");
    const seed = screen.getByText("12-16=7");
    const conditions = screen.getByText("動かす棒 2本");

    expect(difficulty).toBeTruthy();
    expect(seed).toBeTruthy();
    expect(conditions).toBeTruthy();
  });
});

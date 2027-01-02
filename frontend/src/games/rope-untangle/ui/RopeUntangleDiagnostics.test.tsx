import { cleanup, render, screen } from "@testing-library/react";

import type { RopeUntangleDiagnosticSnapshot } from "@/games/rope-untangle/diagnostics";
import { RopeUntangleDiagnostics } from "@/games/rope-untangle/ui/RopeUntangleDiagnostics";

const snapshot: RopeUntangleDiagnosticSnapshot = {
  formatVersion: 1,
  game: "rope-untangle",
  difficulty: "4",
  problemIdentity: {
    generatorVersion: "1",
    seed: "13:1c-24-03-6b-59-8a:ab",
    conditions: { holeCount: 13, ropeCount: 6, pinnedEndCount: 2 },
  },
  buildRevision: "abcdef1234567890",
};

afterEach(cleanup);

describe("RopeUntangleDiagnostics", () => {
  beforeEach(() => {
    render(<RopeUntangleDiagnostics snapshot={snapshot} onClose={vi.fn()} />);
  });

  test("ロープほどき固有の診断値を共通ダイアログへ表示すること", () => {
    const difficulty = screen.getByText("レベル 4");
    const seed = screen.getByText("13:1c-24-03-6b-59-8a:ab");
    const conditions = screen.getByText("穴 13 / ロープ 6 / 動かせない端 2");

    expect(difficulty).toBeTruthy();
    expect(seed).toBeTruthy();
    expect(conditions).toBeTruthy();
  });
});

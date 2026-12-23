import { cleanup, render, screen } from "@testing-library/react";

import type { TentsDiagnosticSnapshot } from "@/games/tents/diagnostics";
import { TentsDiagnostics } from "@/games/tents/ui/TentsDiagnostics";

const snapshot: TentsDiagnosticSnapshot = {
  formatVersion: 1,
  game: "tents",
  difficulty: "5",
  problemIdentity: {
    generatorVersion: "1",
    seed: "120178850101",
    conditions: { size: 10 },
  },
  buildRevision: "abcdef1234567890",
};

afterEach(cleanup);

describe("TentsDiagnostics", () => {
  beforeEach(() => {
    render(<TentsDiagnostics snapshot={snapshot} onClose={vi.fn()} />);
  });

  test("テントと木の診断値を共通ダイアログへ表示すること", () => {
    expect(screen.getByText("レベル 5")).toBeTruthy();
    expect(screen.getByText("120178850101")).toBeTruthy();
    expect(screen.getByText("10×10")).toBeTruthy();
  });
});

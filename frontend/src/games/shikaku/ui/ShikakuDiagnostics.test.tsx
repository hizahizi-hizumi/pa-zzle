import { cleanup, render, screen } from "@testing-library/react";

import type { ShikakuDiagnosticSnapshot } from "@/games/shikaku/diagnostics";
import { ShikakuDiagnostics } from "@/games/shikaku/ui/ShikakuDiagnostics";

const snapshot: ShikakuDiagnosticSnapshot = {
  formatVersion: 1,
  game: "shikaku",
  difficulty: "5",
  problemIdentity: {
    generatorVersion: "1",
    seed: "5000158",
    conditions: { rows: 12, columns: 10, areaProfile: "large" },
  },
  buildRevision: "abcdef1234567890",
};

afterEach(cleanup);

describe("ShikakuDiagnostics", () => {
  beforeEach(() => {
    render(<ShikakuDiagnostics snapshot={snapshot} onClose={vi.fn()} />);
  });

  test("診断値を共通ダイアログへ表示すること", () => {
    expect(screen.getByText("レベル 5")).toBeTruthy();
    expect(screen.getByText("5000158")).toBeTruthy();
    expect(screen.getByText("12行×10列 / 数の選び方 大きめ")).toBeTruthy();
  });
});

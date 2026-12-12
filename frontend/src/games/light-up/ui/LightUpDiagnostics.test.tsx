import { cleanup, render, screen } from "@testing-library/react";

import type { LightUpDiagnosticSnapshot } from "@/games/light-up/diagnostics";
import { LightUpDiagnostics } from "@/games/light-up/ui/LightUpDiagnostics";

const snapshot: LightUpDiagnosticSnapshot = {
  formatVersion: 1,
  game: "light-up",
  difficulty: "5",
  problemIdentity: {
    generatorVersion: "1",
    seed: "climb2:1001007",
    conditions: { size: 10 },
  },
  buildRevision: "abcdef1234567890",
};

afterEach(cleanup);

describe("LightUpDiagnostics", () => {
  beforeEach(() => {
    render(<LightUpDiagnostics snapshot={snapshot} onClose={vi.fn()} />);
  });

  test("美術館の診断値を共通ダイアログへ表示すること", () => {
    expect(screen.getByText("レベル 5")).toBeTruthy();
    expect(screen.getByText("climb2:1001007")).toBeTruthy();
    expect(screen.getByText("10×10")).toBeTruthy();
  });
});

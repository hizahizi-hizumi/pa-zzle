import { cleanup, render, screen } from "@testing-library/react";

import type { NurikabeDiagnosticSnapshot } from "@/games/nurikabe/diagnostics";
import { NurikabeDiagnostics } from "@/games/nurikabe/ui/NurikabeDiagnostics";

const snapshot: NurikabeDiagnosticSnapshot = {
  formatVersion: 1,
  game: "nurikabe",
  difficulty: "4",
  problemIdentity: {
    generatorVersion: "2",
    seed: "....4....1...1.......2.............4...4...4...1..2.....1..1...4...2..............3............2.4..",
    conditions: { width: 10, height: 10 },
  },
  buildRevision: "abcdef1234567890",
};

afterEach(cleanup);

describe("NurikabeDiagnostics", () => {
  beforeEach(() => {
    render(<NurikabeDiagnostics snapshot={snapshot} onClose={vi.fn()} />);
  });

  test("ぬりかべ固有の診断値を共通ダイアログへ表示すること", () => {
    expect(screen.getByText("レベル 4")).toBeTruthy();
    expect(
      screen.getByText(
        "....4....1...1.......2.............4...4...4...1..2.....1..1...4...2..............3............2.4..",
      ),
    ).toBeTruthy();
    expect(screen.getByText("10×10")).toBeTruthy();
  });
});

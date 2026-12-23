import { cleanup, render, screen } from "@testing-library/react";

import type { FleetPuzzleDiagnosticSnapshot } from "@/games/fleet-puzzle/diagnostics";
import { FleetPuzzleDiagnostics } from "@/games/fleet-puzzle/ui/FleetPuzzleDiagnostics";

const snapshot: FleetPuzzleDiagnosticSnapshot = {
  formatVersion: 1,
  game: "fleet-puzzle",
  difficulty: "5",
  problemIdentity: {
    generatorVersion: "1",
    seed: "5000028",
    conditions: {
      size: 10,
      fleet: "5433222111",
      revealPolicy: "any",
      hardestTier: "placement",
    },
  },
  buildRevision: "abcdef1234567890",
};

afterEach(cleanup);

describe("FleetPuzzleDiagnostics", () => {
  beforeEach(() => {
    render(<FleetPuzzleDiagnostics snapshot={snapshot} onClose={vi.fn()} />);
  });

  test("戦艦パズルの診断値を共通ダイアログへ表示すること", () => {
    expect(screen.getByText("レベル 5")).toBeTruthy();
    expect(screen.getByText("5000028")).toBeTruthy();
    expect(screen.getByText("10×10")).toBeTruthy();
  });
});

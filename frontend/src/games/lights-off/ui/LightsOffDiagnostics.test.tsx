import { cleanup, render, screen } from "@testing-library/react";

import type { LightsOffDiagnosticSnapshot } from "@/games/lights-off/diagnostics";
import { LightsOffDiagnostics } from "@/games/lights-off/ui/LightsOffDiagnostics";

const snapshot: LightsOffDiagnosticSnapshot = {
  formatVersion: 1,
  game: "lights-off",
  difficulty: "4",
  problemIdentity: {
    generatorVersion: "1",
    seed: "----#-/--.#--/--##-#/-#----/-.----/------",
    conditions: { size: 6, holeCount: 2, pressCount: 6 },
  },
  buildRevision: "abcdef1234567890",
};

afterEach(cleanup);

describe("LightsOffDiagnostics", () => {
  beforeEach(() => {
    render(<LightsOffDiagnostics snapshot={snapshot} onClose={vi.fn()} />);
  });

  test("消灯パズル固有の診断値を共通ダイアログへ表示すること", () => {
    const difficulty = screen.getByText("レベル 4");
    const seed = screen.getByText("----#-/--.#--/--##-#/-#----/-.----/------");
    const conditions = screen.getByText("盤面 6×6 / 穴 2 / 押すマス 6");

    expect(difficulty).toBeTruthy();
    expect(seed).toBeTruthy();
    expect(conditions).toBeTruthy();
  });
});

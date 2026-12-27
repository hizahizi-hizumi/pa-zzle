import { cleanup, render, screen } from "@testing-library/react";

import type { LightUpDiagnosticSnapshot } from "@/games/light-up/diagnostics";
import { LightUpDiagnostics } from "@/games/light-up/ui/LightUpDiagnostics";

const snapshot: LightUpDiagnosticSnapshot = {
  formatVersion: 1,
  game: "light-up",
  difficulty: "5",
  problemIdentity: {
    generatorVersion: "2",
    seed: "5000158",
    conditions: {
      size: 10,
      blackDensity: 0.3,
      pointSymmetric: true,
      clueRemovalCheck: "uniqueness",
      clueKeepRatio: 0,
    },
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
    expect(screen.getByText("5000158")).toBeTruthy();
    expect(
      screen.getByText(
        "10×10 / 黒 30% 点対称 / 数字を外す条件 一意のみ / 数字を残す目安 0%",
      ),
    ).toBeTruthy();
  });
});

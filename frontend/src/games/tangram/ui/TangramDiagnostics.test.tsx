import { cleanup, render, screen } from "@testing-library/react";

import { createTangramDiagnosticSnapshot } from "@/games/tangram/diagnostics";
import { TANGRAM_GENERATOR_VERSION } from "@/games/tangram/problem/problem";
import { TangramDiagnostics } from "@/games/tangram/ui/TangramDiagnostics";

const snapshot = createTangramDiagnosticSnapshot({
  difficulty: "5",
  problemIdentity: {
    generatorVersion: TANGRAM_GENERATOR_VERSION,
    seed: "0,0 4,0 4,4 0,4",
    conditions: { initialOrientations: "0 6 3 2f 0 4 1" },
  },
  buildRevision: null,
});

afterEach(cleanup);

describe("TangramDiagnostics", () => {
  beforeEach(() => {
    render(<TangramDiagnostics snapshot={snapshot} onClose={vi.fn()} />);
  });

  test("影の輪郭と始めの向きを共通ダイアログへ表示すること", () => {
    expect(screen.getByText("レベル 5")).toBeTruthy();
    expect(screen.getByText("0,0 4,0 4,4 0,4")).toBeTruthy();
    expect(screen.getByText("始めの向き 0 6 3 2f 0 4 1")).toBeTruthy();
  });
});

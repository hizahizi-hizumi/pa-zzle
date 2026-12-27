import { cleanup, render, screen } from "@testing-library/react";

import { createPackingPuzzleDiagnosticSnapshot } from "@/games/packing-puzzle/diagnostics";
import { PACKING_PUZZLE_GENERATOR_VERSION } from "@/games/packing-puzzle/problem/problem";
import { PackingPuzzleDiagnostics } from "@/games/packing-puzzle/ui/PackingPuzzleDiagnostics";

const snapshot = createPackingPuzzleDiagnosticSnapshot({
  difficulty: "5",
  problemIdentity: {
    generatorVersion: PACKING_PUZZLE_GENERATOR_VERSION,
    seed: "AAAB#/AABBB/DD##C/DDCCC",
    conditions: { initialRotations: [3, 2, 1, 0] },
  },
  buildRevision: null,
});

afterEach(cleanup);

describe("PackingPuzzleDiagnostics", () => {
  beforeEach(() => {
    render(<PackingPuzzleDiagnostics snapshot={snapshot} onClose={vi.fn()} />);
  });

  test("答えの格子と始めの向きを共通ダイアログへ表示すること", () => {
    expect(screen.getByText("レベル 5")).toBeTruthy();
    expect(screen.getByText("AAAB#/AABBB/DD##C/DDCCC")).toBeTruthy();
    expect(screen.getByText("始めの向き 3・2・1・0")).toBeTruthy();
  });
});

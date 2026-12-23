import { cleanup, render, screen } from "@testing-library/react";

import type { LoopPuzzleDiagnosticSnapshot } from "@/games/loop-puzzle/diagnostics";
import { LoopPuzzleDiagnostics } from "@/games/loop-puzzle/ui/LoopPuzzleDiagnostics";

const snapshot: LoopPuzzleDiagnosticSnapshot = {
  formatVersion: 1,
  game: "loop-puzzle",
  difficulty: "5",
  problemIdentity: {
    generatorVersion: "1",
    seed: "5000007",
    conditions: {
      columns: 8,
      rows: 10,
      enclosedRatio: 0.55,
      clueRemovalCheck: "four-steps",
      clueRatio: 0.37,
    },
  },
  buildRevision: "abcdef1234567890",
};

afterEach(cleanup);

describe("LoopPuzzleDiagnostics", () => {
  beforeEach(() => {
    render(<LoopPuzzleDiagnostics snapshot={snapshot} onClose={vi.fn()} />);
  });

  test("レベルと候補番号と生成条件を表示すること", () => {
    const shown = [
      "レベル 5",
      "5000007",
      "10行×8列 / 囲む目安 55% / 数字を外す条件 4手先までで解ける / 数字を残す目安 37%",
    ].map((text) => screen.queryByText(text));

    expect(shown).not.toContain(null);
  });
});

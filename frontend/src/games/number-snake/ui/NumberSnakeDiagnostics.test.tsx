import { cleanup, render, screen } from "@testing-library/react";

import type { NumberSnakeDiagnosticSnapshot } from "@/games/number-snake/diagnostics";
import { NumberSnakeDiagnostics } from "@/games/number-snake/ui/NumberSnakeDiagnostics";

function createSnapshot(
  hiddenRunLimit: 8 | null,
): NumberSnakeDiagnosticSnapshot {
  return {
    formatVersion: 1,
    game: "number-snake",
    difficulty: "5",
    problemIdentity: {
      generatorVersion: "1",
      seed: "41",
      conditions: { size: 8, keepRatio: 0.35, hiddenRunLimit },
    },
    buildRevision: "abcdef1234567890",
  };
}

afterEach(cleanup);

describe("NumberSnakeDiagnostics", () => {
  const cases = [
    [8, "8×8 / 残す割合の下限 35% / 続けて隠す上限 8個"],
    [null, "8×8 / 残す割合の下限 35% / 続けて隠す上限 なし"],
  ] as const;

  test.each(cases)(
    "続けて隠す上限が %s の問題の、難易度・候補番号・生成条件を示すこと",
    (hiddenRunLimit, conditions) => {
      render(
        <NumberSnakeDiagnostics
          snapshot={createSnapshot(hiddenRunLimit)}
          onClose={vi.fn()}
        />,
      );

      expect(screen.getByText("レベル 5")).toBeTruthy();
      expect(screen.getByText("41")).toBeTruthy();
      expect(screen.getByText(conditions)).toBeTruthy();
    },
  );
});

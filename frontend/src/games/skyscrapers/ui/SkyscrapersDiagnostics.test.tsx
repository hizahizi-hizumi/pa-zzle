import { cleanup, render, screen } from "@testing-library/react";
import type { SkyscrapersDiagnosticSnapshot } from "@/games/skyscrapers/diagnostics";
import { SkyscrapersDiagnostics } from "@/games/skyscrapers/ui/SkyscrapersDiagnostics";

const snapshot: SkyscrapersDiagnosticSnapshot = {
  formatVersion: 1,
  game: "skyscrapers",
  difficulty: "5",
  problemIdentity: {
    generatorVersion: "1",
    seed: "5000132",
    conditions: {
      size: 7,
      readingWeightLimit: 24,
      crossCheckRounds: 1,
      clueKeepRatio: 0.55,
    },
  },
  buildRevision: "abcdef1234567890",
};

afterEach(cleanup);

describe("SkyscrapersDiagnostics", () => {
  beforeEach(() => {
    render(<SkyscrapersDiagnostics snapshot={snapshot} onClose={vi.fn()} />);
  });

  test("難易度・候補番号・生成条件を示すこと", () => {
    const texts = [
      "レベル 5",
      "5000132",
      "7×7 / 1本の並び 24通りまで / 突き合わせ あり / 数字を残す目安 55%",
    ].map((text) => screen.queryByText(text));

    expect(texts.every((element) => element !== null)).toBe(true);
  });
});

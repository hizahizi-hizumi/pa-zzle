import { cleanup, render, screen } from "@testing-library/react";
import { createKotobaAteDiagnosticSnapshot } from "@/games/kotoba-ate/diagnostics";
import { createKotobaAteProblemIdentity } from "@/games/kotoba-ate/problem/problem";
import { KotobaAteDiagnostics } from "@/games/kotoba-ate/ui/KotobaAteDiagnostics";

const snapshot = createKotobaAteDiagnosticSnapshot({
  difficulty: "3",
  problemIdentity: createKotobaAteProblemIdentity({
    opener: "げんかん",
    answer: "かいがん",
  }),
  buildRevision: "abcdef1234567890",
});

afterEach(cleanup);

describe("KotobaAteDiagnostics", () => {
  beforeEach(() => {
    render(<KotobaAteDiagnostics snapshot={snapshot} onClose={vi.fn()} />);
  });

  test("最初の1語と答えを共通ダイアログへ表示すること", () => {
    const shown = ["レベル 3", "げんかん/かいがん"].map((text) =>
      screen.queryByText(text),
    );

    expect(shown).not.toContain(null);
  });
});

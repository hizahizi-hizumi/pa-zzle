import { cleanup, render, screen } from "@testing-library/react";

import { createWadoKaichinDiagnosticSnapshot } from "@/games/wado-kaichin/diagnostics";
import { createWadoKaichinProblemIdentity } from "@/games/wado-kaichin/problem/problem";
import { WadoKaichinDiagnostics } from "@/games/wado-kaichin/ui/WadoKaichinDiagnostics";

const snapshot = createWadoKaichinDiagnosticSnapshot({
  difficulty: "5",
  problemIdentity: createWadoKaichinProblemIdentity({
    surroundings: { left: "決", top: "限", right: "住", bottom: "着" },
  }),
  buildRevision: "abcdef1234567890",
});

afterEach(cleanup);

describe("WadoKaichinDiagnostics", () => {
  beforeEach(() => {
    render(<WadoKaichinDiagnostics snapshot={snapshot} onClose={vi.fn()} />);
  });

  test("診断値を共通ダイアログへ表示すること", () => {
    const level = screen.getByText("レベル 5");
    const seed = screen.getByText("決限住着");

    expect(level).toBeTruthy();
    expect(seed).toBeTruthy();
  });
});

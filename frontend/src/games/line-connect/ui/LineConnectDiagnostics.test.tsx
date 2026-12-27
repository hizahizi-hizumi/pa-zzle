import { cleanup, render, screen } from "@testing-library/react";

import type { LineConnectDiagnosticSnapshot } from "@/games/line-connect/diagnostics";
import { LineConnectDiagnostics } from "@/games/line-connect/ui/LineConnectDiagnostics";

const snapshot: LineConnectDiagnosticSnapshot = {
  formatVersion: 1,
  game: "line-connect",
  difficulty: "5",
  problemIdentity: {
    generatorVersion: "1",
    seed: "diagnostic-seed",
    conditions: {
      width: 8,
      height: 10,
      lineCount: 9,
      readingDepthLimit: 4,
      deepeningStepCount: 60,
    },
  },
  buildRevision: "abcdef1234567890",
};

afterEach(cleanup);

describe("LineConnectDiagnostics", () => {
  beforeEach(() => {
    render(<LineConnectDiagnostics snapshot={snapshot} onClose={vi.fn()} />);
  });

  test("難易度・seed・問題の条件を表示すること", () => {
    const condition = screen.getByText("10行×8列 / 線 9本");

    expect(condition).toBeTruthy();
    expect(screen.getByText("レベル 5")).toBeTruthy();
    expect(screen.getByText("diagnostic-seed")).toBeTruthy();
  });
});

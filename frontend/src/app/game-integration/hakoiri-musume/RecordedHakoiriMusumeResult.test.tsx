import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { RecordedHakoiriMusumeResult } from "@/app/game-integration/hakoiri-musume/RecordedHakoiriMusumeResult";
import { createHakoiriMusumeResult } from "@/games/hakoiri-musume/play/use-hakoiri-musume-play";
import {
  decodeHakoiriMusumePoolEntry,
  listHakoiriMusumePoolEntries,
} from "@/games/hakoiri-musume/problem/problem-pool";

vi.mock("@/lib/internal-diagnostics", () => ({
  internalDiagnosticsAvailable: false,
  buildRevision: null,
}));

afterEach(cleanup);

describe("RecordedHakoiriMusumeResult", () => {
  describe("最短手数で解いた結果の場合", () => {
    const { identity, workload } = decodeHakoiriMusumePoolEntry(
      listHakoiriMusumePoolEntries("1")[0]!,
    );
    const result = createHakoiriMusumeResult(
      {
        elapsedMs: 60_000,
        moveCount: workload.optimalMoveCount,
        completionMoveCount: workload.optimalMoveCount,
        undoCount: 0,
        restartCount: 0,
      },
      workload,
    );

    beforeEach(() => {
      render(
        <MemoryRouter>
          <RecordedHakoiriMusumeResult
            difficulty="1"
            problemIdentity={identity}
            result={result}
            recordFeedback={{ kind: "none" }}
            onReplay={undefined}
            navigation={{
              openGameHome: vi.fn(),
              backToAppHome: vi.fn(),
              startNewProblem: vi.fn(),
            }}
          />
        </MemoryRouter>,
      );
    });

    test("レベルと、最短との差が0であることを示すこと", () => {
      const level = screen.getByText("レベル 1");
      const moveDelta = screen.getByLabelText("最短手数と同じ ±0手");

      expect(level).toBeTruthy();
      expect(moveDelta).toBeTruthy();
    });
  });
});

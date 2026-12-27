import type { PlayRecord } from "@pa-zzle/shared/records/play-record";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { createMinesweeperPlayRecord } from "@/games/minesweeper/play-record";
import { selectMinesweeperProblemForDifficulty } from "@/games/minesweeper/problem-selection";
import { createNanpurePlayRecord } from "@/games/nanpure/play-record";
import { selectNanpureProblemForDifficulty } from "@/games/nanpure/problem-selection";
import { CollectionScreen } from "@/views/PlayRecordsView/CollectionScreen";

const now = new Date(2026, 3, 7).getTime();
const minesweeperRecord = createMinesweeperPlayRecord({
  difficulty: "1",
  problemIdentity: selectMinesweeperProblemForDifficulty("1", "collection")
    .identity,
  startedAt: now - 500_000,
  completedAt: now - 400_000,
  result: { elapsedMs: 100_000, mistakeCount: 0, minimumOpenCount: 10 },
});
const laterNanpureRecord = createNanpurePlayRecord({
  difficulty: "1",
  problemIdentity: selectNanpureProblemForDifficulty("1", "collection")
    .identity,
  startedAt: now - 300_000,
  completedAt: now - 200_000,
  result: {
    elapsedMs: 100_000,
    mistakeCount: 0,
    undoCount: 0,
    restartCount: 0,
  },
});

function createScreen(records: readonly PlayRecord[]) {
  return (
    <MemoryRouter>
      <CollectionScreen records={records} now={now} />
    </MemoryRouter>
  );
}

function getSelectedTowerName(): string | null | undefined {
  return screen
    .getAllByRole("button", { name: /内訳を見る/, pressed: true })[0]
    ?.getAttribute("aria-label");
}

afterEach(cleanup);

describe("CollectionScreen", () => {
  describe("クリアした問題がある場合", () => {
    beforeEach(() => {
      render(createScreen([minesweeperRecord, laterNanpureRecord]));
    });

    test("最後にクリアした問題のゲームを選んでおくこと", () => {
      const name = getSelectedTowerName();

      expect(name).toMatch(/^ナンプレ 1問/);
    });
  });

  describe("クリアした問題が無い場合", () => {
    let rerender: ReturnType<typeof render>["rerender"];

    beforeEach(() => {
      ({ rerender } = render(createScreen([])));
    });

    test("記録が届いたら、最後にクリアした問題のゲームを選ぶこと", () => {
      rerender(createScreen([minesweeperRecord]));

      expect(getSelectedTowerName()).toMatch(/^マインスイーパー 1問/);
    });

    test("ゲームを選んだ後に記録が届いても、選んだゲームを替えないこと", () => {
      fireEvent.click(screen.getByRole("button", { name: /^線つなぎパズル / }));
      rerender(createScreen([minesweeperRecord]));

      expect(getSelectedTowerName()).toMatch(/^線つなぎパズル 0問/);
    });
  });

  describe("ほかのゲームのより新しい記録が、記録を見ている間に届く場合", () => {
    let rerender: ReturnType<typeof render>["rerender"];

    beforeEach(() => {
      ({ rerender } = render(createScreen([minesweeperRecord])));
    });

    test("選んでおいたゲームを替えないこと", () => {
      rerender(createScreen([minesweeperRecord, laterNanpureRecord]));
      const name = getSelectedTowerName();

      expect(name).toMatch(/^マインスイーパー 1問/);
    });
  });
});

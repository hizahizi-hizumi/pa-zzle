import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { TsumeShogiProblemPoolGate } from "@/app/game-integration/tsume-shogi/TsumeShogiProblemPoolGate";
import type { TsumeShogiProblemPoolStatus } from "@/games/tsume-shogi/play/use-tsume-shogi-problem-pool";

const problemPool = vi.hoisted(() => ({
  status: "loaded" as TsumeShogiProblemPoolStatus,
}));

vi.mock("@/games/tsume-shogi/play/use-tsume-shogi-problem-pool", () => ({
  useTsumeShogiProblemPool: () => ({
    status: problemPool.status,
    load: async () => problemPool.status,
  }),
}));

afterEach(cleanup);

describe("TsumeShogiProblemPoolGate", () => {
  function renderGate(status: TsumeShogiProblemPoolStatus): void {
    problemPool.status = status;
    render(
      <MemoryRouter>
        <TsumeShogiProblemPoolGate>
          <p>プレイ画面</p>
        </TsumeShogiProblemPoolGate>
      </MemoryRouter>,
    );
  }

  describe("問題集を読み込んでいる場合", () => {
    beforeEach(() => renderGate("loading"));

    test("プレイ画面を出さず、読み込んでいることとゲームのホームへ戻る導線を出すこと", () => {
      const play = screen.queryByText("プレイ画面");
      const message = screen.getByText("問題を読み込んでいます");
      const backLink = screen.getByRole("link", { name: "問題選択へ戻る" });

      expect(play).toBeNull();
      expect(message).toBeTruthy();
      expect(backLink.getAttribute("href")).toBe("/puzzles/tsume-shogi");
    });
  });

  describe("問題集を読み込めなかった場合", () => {
    beforeEach(() => renderGate("failed"));

    test("プレイ画面を出さず、読み込めなかったことと再読み込みの案内を出すこと", () => {
      const play = screen.queryByText("プレイ画面");
      const message = screen.getByText("問題を読み込めませんでした");
      const reload = screen.getByRole("button", { name: "再読み込み" });

      expect(play).toBeNull();
      expect(message).toBeTruthy();
      expect(reload).toBeTruthy();
    });
  });

  describe("問題集を読み込み終えた場合", () => {
    beforeEach(() => renderGate("loaded"));

    test("プレイ画面を出すこと", () => {
      const play = screen.getByText("プレイ画面");

      expect(play).toBeTruthy();
    });
  });
});

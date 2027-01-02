import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { PlayDataGate } from "@/app/game-integration/PlayDataGate";
import type { PlayDataStatus } from "@/app/game-integration/use-play-data-loading";

const playData = vi.hoisted(() => ({
  status: "loaded" as PlayDataStatus,
}));

vi.mock("@/app/game-integration/use-play-data-loading", () => ({
  usePlayDataLoading: () => ({
    status: playData.status,
    load: async () => playData.status,
  }),
}));

afterEach(cleanup);

describe("PlayDataGate", () => {
  const game = { id: "tsume-shogi", homePath: "/puzzles/tsume-shogi" } as const;
  const data = { load: async () => {}, isLoaded: () => true };

  function renderGate(status: PlayDataStatus): void {
    playData.status = status;
    render(
      <MemoryRouter>
        <PlayDataGate game={game} data={data}>
          <p>プレイ画面</p>
        </PlayDataGate>
      </MemoryRouter>,
    );
  }

  describe("データを読み込んでいる場合", () => {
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

  describe("データを読み込めなかった場合", () => {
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

  describe("データを読み込み終えた場合", () => {
    beforeEach(() => renderGate("loaded"));

    test("プレイ画面を出すこと", () => {
      const play = screen.getByText("プレイ画面");

      expect(play).toBeTruthy();
    });
  });
});

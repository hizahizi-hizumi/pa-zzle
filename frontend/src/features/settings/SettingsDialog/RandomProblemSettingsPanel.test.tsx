import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import {
  randomProblemSettings,
  _private as randomSettingsPrivate,
} from "@/features/random-play/random-problem-settings";
import { GameCatalogProvider } from "@/features/settings/GameCatalogContext";
import { RandomProblemSettingsPanel } from "@/features/settings/SettingsDialog/RandomProblemSettingsPanel";

const allButPerfect = [
  "untouched",
  "attempted",
  "clear",
  "good",
  "great",
] as const;

function renderPanel(initialGameId?: string) {
  render(
    <GameCatalogProvider games={[{ id: "nanpure", name: "ナンプレ" }]}>
      <RandomProblemSettingsPanel initialGameId={initialGameId} />
    </GameCatalogProvider>,
  );
}

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  randomSettingsPrivate.reset();
});

describe("RandomProblemSettingsPanel", () => {
  describe("全パズルを適用先にした場合", () => {
    beforeEach(() => {
      renderPanel();
    });

    test("6つの状態から出題対象を選べること", () => {
      const checkboxes = screen.getAllByRole("checkbox");

      expect(checkboxes).toHaveLength(6);
    });

    test("状態を外すと、全パズルの出題対象から外して保存すること", () => {
      fireEvent.click(screen.getByRole("checkbox", { name: /perfect/ }));

      const { global } = randomProblemSettings.getSnapshot();

      expect(global).not.toContain("perfect");
    });
  });

  describe("全パズルの設定を使っているゲームを適用先にした場合", () => {
    beforeEach(() => {
      randomProblemSettings.setGlobal(allButPerfect);
      renderPanel("nanpure");
    });

    test("渡したゲームを適用先に選んでいること", () => {
      const scope = screen.getByLabelText("適用先") as HTMLSelectElement;

      expect(scope.value).toBe("nanpure");
    });

    test("共通に戻す操作を出さないこと", () => {
      const restoreButton = screen.queryByRole("button", {
        name: "共通に戻す",
      });

      expect(restoreButton).toBeNull();
    });

    test("状態を選ぶと、全パズルの設定を変えずに、そのゲームだけの出題対象を作ること", () => {
      fireEvent.click(screen.getByRole("checkbox", { name: /perfect/ }));

      const { global, overrides } = randomProblemSettings.getSnapshot();

      expect(overrides.nanpure).toContain("perfect");
      expect(global).not.toContain("perfect");
    });
  });

  describe("ゲームだけの出題対象を持つゲームを適用先にした場合", () => {
    beforeEach(() => {
      randomProblemSettings.setGlobal(allButPerfect);
      randomProblemSettings.setGame("nanpure", [...allButPerfect, "perfect"]);
      renderPanel("nanpure");
    });

    test("共通に戻すを押すと、そのゲームだけの出題対象を消して全パズルの設定に戻すこと", () => {
      fireEvent.click(screen.getByRole("button", { name: "共通に戻す" }));

      const { overrides } = randomProblemSettings.getSnapshot();
      const effective = randomProblemSettings.getEffective("nanpure");

      expect(overrides.nanpure).toBeUndefined();
      expect(effective).not.toContain("perfect");
    });
  });
});

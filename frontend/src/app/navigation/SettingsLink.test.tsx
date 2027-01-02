import { cleanup, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { SettingsLink } from "@/app/navigation/SettingsLink";
import { _private } from "@/features/settings/home-screen-guide";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  _private.resetCache();
});

describe("SettingsLink", () => {
  describe("ホーム画面に追加する手順をまだ開いていないスマートフォンの場合", () => {
    beforeEach(() => {
      vi.spyOn(navigator, "userAgent", "get").mockReturnValue(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X)",
      );
      render(
        <MemoryRouter>
          <SettingsLink />
        </MemoryRouter>,
      );
    });

    test("設定への入口に未読の印を付けること", () => {
      const settings = screen.getByRole("link", { name: "設定" });
      const dot = within(settings).queryByRole("img", { name: "未読" });

      expect(dot).toBeTruthy();
    });
  });
});

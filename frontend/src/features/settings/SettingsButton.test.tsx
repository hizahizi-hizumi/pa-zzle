import { cleanup, render } from "@testing-library/react";

import { SettingsButton } from "@/features/settings/SettingsButton";
import { SettingsDialog } from "@/features/settings/SettingsDialog";

vi.mock("@/features/settings/SettingsDialog", () => ({
  SettingsDialog: vi.fn(() => null),
}));

afterEach(() => {
  cleanup();
  vi.mocked(SettingsDialog).mockClear();
});

describe("SettingsButton", () => {
  describe("ゲームを渡した場合", () => {
    beforeEach(() => {
      render(<SettingsButton initialGameId="nanpure" />);
    });

    test("設定のダイアログに、ゲームの ID を出題設定の適用先の初めの値として渡すこと", () => {
      const [props] = vi.mocked(SettingsDialog).mock.calls.at(-1) ?? [];

      expect(props?.initialGameId).toBe("nanpure");
    });
  });
});

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { unreadablePlayNotice } from "@/app/game-integration/unreadable-play-notice";
import { UnreadablePlayDialog } from "@/app/UnreadablePlayDialog";

const title = "途中の盤面を引き継げませんでした";

afterEach(() => {
  cleanup();
  unreadablePlayNotice.dismiss();
});

describe("UnreadablePlayDialog", () => {
  beforeEach(() => {
    render(<UnreadablePlayDialog />);
    act(unreadablePlayNotice.show);
  });

  test("途中の盤面を引き継げなかったことを知らせること", () => {
    const dialog = screen.getByRole("dialog", { name: title });

    expect(dialog).toBeTruthy();
  });

  test("最初から遊ぶを押すと、知らせを閉じること", () => {
    const dialog = within(screen.getByRole("dialog", { name: title }));

    fireEvent.click(dialog.getByRole("button", { name: "最初から遊ぶ" }));
    const shown = unreadablePlayNotice.isShown();

    expect(shown).toBe(false);
  });
});

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { RandomProblemUnavailableDialog } from "@/app/RandomProblemUnavailableDialog";
import { randomProblemUnavailable } from "@/features/random-play/random-problem-unavailable";
import { GameCatalogProvider } from "@/features/settings/GameCatalogContext";

function renderDialog() {
  return render(
    <GameCatalogProvider games={[{ id: "nanpure", name: "ナンプレ" }]}>
      <RandomProblemUnavailableDialog />
    </GameCatalogProvider>,
  );
}

beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});

afterEach(() => {
  cleanup();
  randomProblemUnavailable.dismiss();
  vi.unstubAllGlobals();
});

describe("出題候補がない場合", () => {
  describe("今回だけ全問から遊べる候補がある場合", () => {
    let onPlayAny: () => void;

    beforeEach(() => {
      onPlayAny = vi.fn();
      renderDialog();
      act(() =>
        randomProblemUnavailable.show({
          gameId: "nanpure",
          avoidsCurrentProblem: false,
          onPlayAny,
        }),
      );
    });

    test("今回だけ全問から遊ぶを押すと、全問から遊び、知らせを閉じること", () => {
      const dialog = within(
        screen.getByRole("dialog", { name: "条件に合う問題がありません" }),
      );

      fireEvent.click(
        dialog.getByRole("button", { name: "今回だけ全問から遊ぶ" }),
      );
      const unavailable = randomProblemUnavailable.getSnapshot();

      expect(onPlayAny).toHaveBeenCalledExactlyOnceWith();
      expect(unavailable).toBeNull();
    });
  });

  describe("今回だけ遊べる候補もない場合", () => {
    beforeEach(() => {
      renderDialog();
      act(() =>
        randomProblemUnavailable.show({
          gameId: "nanpure",
          avoidsCurrentProblem: false,
        }),
      );
    });

    test("今回だけ全問から遊ぶ操作を出さないこと", () => {
      const dialog = within(
        screen.getByRole("dialog", { name: "条件に合う問題がありません" }),
      );

      const playAny = dialog.queryByRole("button", {
        name: "今回だけ全問から遊ぶ",
      });

      expect(playAny).toBeNull();
    });

    test("出題対象を変更を押すと、設定を開くこと", () => {
      const dialog = within(
        screen.getByRole("dialog", { name: "条件に合う問題がありません" }),
      );

      fireEvent.click(dialog.getByRole("button", { name: "出題対象を変更" }));
      const settings = screen.getByRole("dialog", { name: "設定" });

      expect(settings).toBeTruthy();
    });
  });

  describe("出題対象を変える画面がある場合", () => {
    let openTargetsScreen: () => void;

    beforeEach(() => {
      openTargetsScreen = vi.fn();
      renderDialog();
      act(() =>
        randomProblemUnavailable.show({
          gameId: "nanpure",
          avoidsCurrentProblem: false,
          openTargetsScreen,
        }),
      );
    });

    test("出題対象を変更を押すと、設定を重ねずに、その画面を開くこと", () => {
      fireEvent.click(screen.getByRole("button", { name: "出題対象を変更" }));
      const settings = screen.queryByRole("dialog", { name: "設定" });

      expect(openTargetsScreen).toHaveBeenCalledExactlyOnceWith();
      expect(settings).toBeNull();
    });
  });

  describe("遊んでいる問題とは別の問題を探した場合", () => {
    beforeEach(() => {
      renderDialog();
      act(() =>
        randomProblemUnavailable.show({
          gameId: "nanpure",
          avoidsCurrentProblem: true,
        }),
      );
    });

    test("別の問題が無いことを知らせること", () => {
      const dialog = screen.getByRole("dialog", {
        name: "条件に合う別の問題がありません",
      });

      expect(dialog).toBeTruthy();
    });
  });
});

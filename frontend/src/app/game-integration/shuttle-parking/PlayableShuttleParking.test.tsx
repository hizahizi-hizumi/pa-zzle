import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { renderPlayable } from "@/app/game-integration/playable-game.test-support";
import { PlayableShuttleParking } from "@/app/game-integration/shuttle-parking/PlayableShuttleParking";
import { shuttleParkingCatalogEntry } from "@/app/game-integration/shuttle-parking/shuttle-parking-catalog-entry";
import { SHUTTLE_PARKING_DISPLAY_NAME } from "@/games/shuttle-parking/display-name";
import { selectShuttleParkingProblemById } from "@/games/shuttle-parking/problem-selection";

const internalDiagnostics = vi.hoisted(() => ({ available: false }));

vi.mock("@/lib/internal-diagnostics", () => ({
  get internalDiagnosticsAvailable() {
    return internalDiagnostics.available;
  },
  buildRevision: null,
}));

afterEach(() => {
  cleanup();
  internalDiagnostics.available = false;
  vi.restoreAllMocks();
  window.localStorage.clear();
  window.sessionStorage.clear();
});

function renderPlay(): void {
  renderPlayable(PlayableShuttleParking, "shuttle-parking", {
    difficulty: "1",
    problemId: problemId!,
  });
}

function openMenu(): void {
  fireEvent.pointerDown(screen.getByRole("button", { name: "その他の操作" }), {
    button: 0,
    ctrlKey: false,
  });
}

const [problemId] = shuttleParkingCatalogEntry.listPoolProblemIds("1");
const selected = selectShuttleParkingProblemById("1", problemId!)!;

describe("PlayableShuttleParking", () => {
  describe("問題集にある問題IDで開いた場合", () => {
    beforeEach(() => {
      renderPlay();
    });

    test("その問題のプレイ画面を表示すること", () => {
      const heading = screen.getByRole("heading", {
        name: SHUTTLE_PARKING_DISPLAY_NAME,
      });
      const lot = screen.getByRole("group", { name: "送迎パーキングの駐車場" });

      expect(heading).toBeTruthy();
      expect(within(lot).getAllByRole("button")).toHaveLength(
        selected.problem.lot.cars.length,
      );
    });

    test("戻るボタンでゲームのホームへ移ること", () => {
      fireEvent.click(screen.getByRole("button", { name: "問題選択へ戻る" }));

      expect(screen.getByText("ゲームのホーム画面")).toBeTruthy();
    });

    test("内部診断を使えないビルドではメニューに検証情報を出さないこと", () => {
      openMenu();

      const item = screen.queryByRole("menuitem", { name: "検証情報" });

      expect(item).toBeNull();
    });
  });

  describe("内部診断を使えるビルドの場合", () => {
    beforeEach(() => {
      internalDiagnostics.available = true;
      renderPlay();
      openMenu();
    });

    test("メニューの検証情報から出題中の問題の符号を開けること", () => {
      fireEvent.click(screen.getByRole("menuitem", { name: "検証情報" }));

      const dialog = within(screen.getByRole("dialog", { name: "検証情報" }));

      expect(dialog.getByText(selected.identity.seed)).toBeTruthy();
    });
  });
});

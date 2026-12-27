import {
  act,
  cleanup,
  fireEvent,
  screen,
  within,
} from "@testing-library/react";
import { kotobaAteCatalogEntry } from "@/app/game-integration/kotoba-ate/kotoba-ate-catalog-entry";
import {
  _private,
  PlayableKotobaAte,
} from "@/app/game-integration/kotoba-ate/PlayableKotobaAte";
import { renderPlayable } from "@/app/game-integration/playable-game.test-support";
import { PLAY_MENU_TRIGGER_LABEL } from "@/components/play-menu-operations";
import { createKotobaAteResult } from "@/games/kotoba-ate/play/use-kotoba-ate-play";
import { createKotobaAteProblemIdentity } from "@/games/kotoba-ate/problem/problem";

const internalDiagnostics = vi.hoisted(() => ({ available: false }));

vi.mock("@/lib/internal-diagnostics", () => ({
  get internalDiagnosticsAvailable() {
    return internalDiagnostics.available;
  },
  buildRevision: null,
}));

const [problemId] = kotobaAteCatalogEntry.listPoolProblemIds("1");

function readSelectedRow(): string | null {
  return screen
    .getByRole("button", { pressed: true, hidden: true })
    .getAttribute("aria-label");
}

function getKanaKey(kana: string): HTMLElement {
  return within(screen.getByRole("group", { name: "文字のキー" })).getByRole(
    "button",
    { name: new RegExp(`^${kana}($|、|。)`) },
  );
}

async function renderPlay(): Promise<void> {
  await act(async () => {
    renderPlayable(PlayableKotobaAte, "kotoba-ate", {
      difficulty: "1",
      problemId: problemId!,
    });
  });
}

afterEach(() => {
  cleanup();
  internalDiagnostics.available = false;
  window.localStorage.clear();
  window.sessionStorage.clear();
});

describe("PlayableKotobaAte", () => {
  describe("問題集の問題 ID で開いた場合", () => {
    beforeEach(renderPlay);

    test("行を選んで画面のキーを押すと、その文字を盤面に入れること", () => {
      fireEvent.click(screen.getByRole("button", { name: "か行" }));
      fireEvent.click(getKanaKey("か"));

      const slots = screen.getAllByRole("button", { name: /^[1-4]文字目 か$/ });

      expect(slots).toHaveLength(1);
    });
  });

  describe("行を選んでから、ほかの画面を開いて戻った場合", () => {
    beforeEach(async () => {
      await renderPlay();
      fireEvent.click(screen.getByRole("button", { name: "か行" }));
      cleanup();
      await renderPlay();
    });

    test("選んだ行のままにし、リセットで最初の行に戻すこと", () => {
      const restored = readSelectedRow();
      fireEvent.pointerDown(
        screen.getByRole("button", { name: PLAY_MENU_TRIGGER_LABEL }),
        { button: 0, ctrlKey: false },
      );
      fireEvent.click(screen.getByRole("menuitem", { name: "リセット" }));

      const reset = readSelectedRow();

      expect(restored).toBe("か行");
      expect(reset).toBe("あ行");
    });
  });

  describe("文字を入れてから、ほかの画面を開いて戻った場合", () => {
    beforeEach(async () => {
      await renderPlay();
      fireEvent.click(getKanaKey("あ"));
      cleanup();
    });

    test("打ちかけの文字を残すこと", async () => {
      await renderPlay();
      const slots = screen.getAllByRole("button", { name: /^[1-4]文字目 あ$/ });

      expect(slots).toHaveLength(1);
    });
  });

  describe("内部診断を使えるビルドの場合", () => {
    beforeEach(async () => {
      internalDiagnostics.available = true;
      await renderPlay();
      fireEvent.pointerDown(
        screen.getByRole("button", { name: "その他の操作" }),
        { button: 0, ctrlKey: false },
      );
    });

    test("メニューの検証情報から、出題中の問題を確かめられること", () => {
      fireEvent.click(screen.getByRole("menuitem", { name: "検証情報" }));

      const dialog = within(screen.getByRole("dialog", { name: "検証情報" }));

      expect(dialog.getByText("レベル 1")).toBeTruthy();
    });
  });
});

describe("createPlayRecord", () => {
  const { createPlayRecord } = _private;
  const completed = {
    difficulty: "4",
    problemIdentity: createKotobaAteProblemIdentity({
      answer: "かいがん",
      openedIndex: 3,
    }),
    startedAt: 1_000,
    completedAt: 241_000,
    result: createKotobaAteResult({ elapsedMs: 240_000, guessCount: 3 }, 4),
  } as const;

  test("言葉の文字数を記録に残すこと", () => {
    const record = createPlayRecord(completed);

    expect(record.payload.wordLength).toBe(4);
  });
});

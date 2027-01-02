import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { renderPlayable } from "@/app/game-integration/playable-game.test-support";
import {
  _private,
  PlayableWadoKaichin,
} from "@/app/game-integration/wado-kaichin/PlayableWadoKaichin";
import { wadoKaichinCatalogEntry } from "@/app/game-integration/wado-kaichin/wado-kaichin-catalog-entry";
import type { DifficultyLevel } from "@/games/difficulty";
import { createWadoKaichinResult } from "@/games/wado-kaichin/play/use-wado-kaichin-play";
import dictionaryJson from "@/games/wado-kaichin/problem/dictionary.json";
import { wadoKaichinDictionaryFile } from "@/games/wado-kaichin/problem/dictionary-file";
import { createWadoKaichinProblemIdentity } from "@/games/wado-kaichin/problem/problem";

// プレイ画面は熟語と読みの一覧を読み込んだ後に描かれるので、ファイルの内容を先に置いておく。
wadoKaichinDictionaryFile.store(dictionaryJson);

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
  window.localStorage.clear();
  window.sessionStorage.clear();
});

function renderPlay(difficulty: DifficultyLevel): void {
  renderPlayable(PlayableWadoKaichin, "wado-kaichin", {
    difficulty,
    problemId: wadoKaichinCatalogEntry.listPoolProblemIds(difficulty)[0]!,
  });
}

describe("PlayableWadoKaichin", () => {
  describe("レベル 1 の問題の場合", () => {
    beforeEach(() => renderPlay("1"));

    test("穴の空いた硬貨と、読みのキーを持つプレイ画面を表示すること", () => {
      const coin = screen.getByRole("img", { name: /真ん中は空き$/ });
      const keys = screen.getByRole("group", { name: "文字のキー" });

      expect(coin).toBeTruthy();
      expect(keys).toBeTruthy();
    });

    test("打った読みの漢字を、候補に並べること", () => {
      fireEvent.keyDown(document.body, { key: "i" });

      const candidates = within(
        screen.getByRole("group", { name: "候補の漢字" }),
      ).getAllByRole("button");

      expect(candidates.map(({ textContent }) => textContent)).toEqual([
        ...wadoKaichinDictionaryFile.get().listKanjiByReading("い"),
      ]);
    });
  });

  describe("内部診断を使える環境の場合", () => {
    beforeEach(() => {
      internalDiagnostics.available = true;
      renderPlay("2");
      fireEvent.pointerDown(
        screen.getByRole("button", { name: "その他の操作" }),
        { button: 0, ctrlKey: false },
      );
    });

    test("メニューの検証情報から出題中の問題の検証情報を開けること", () => {
      fireEvent.click(screen.getByRole("menuitem", { name: "検証情報" }));

      const dialog = screen.getByRole("dialog", { name: "検証情報" });

      expect(within(dialog).getByText("レベル 2")).toBeTruthy();
    });
  });
});

describe("createPlayRecord", () => {
  const { createPlayRecord } = _private;
  const workload = {
    earliestRank: 2,
    secondRank: 4,
    fewestContinuationCount: 6,
  };
  const completed = {
    difficulty: "3",
    problemIdentity: createWadoKaichinProblemIdentity({
      surroundings: { left: "決", top: "限", right: "住", bottom: "着" },
    }),
    startedAt: 1_000,
    completedAt: 41_000,
    result: createWadoKaichinResult(
      { elapsedMs: 40_000, mismatchedKanjiCount: 1 },
      workload,
    ),
  } as const;

  test("結果の基準時間を決めた量を記録に残すこと", () => {
    const record = createPlayRecord(completed);

    expect(record.payload.workload).toEqual(workload);
  });
});

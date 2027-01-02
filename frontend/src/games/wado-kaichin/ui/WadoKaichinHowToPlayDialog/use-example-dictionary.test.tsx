import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { wadoKaichinDictionaryFile } from "@/games/wado-kaichin/problem/dictionary-file";
import { okuriganaOperationExample } from "@/games/wado-kaichin/ui/WadoKaichinHowToPlayDialog/example-definitions";
import { TouchableExample } from "@/games/wado-kaichin/ui/WadoKaichinHowToPlayDialog/TouchableExample";

function readReading(): string | null {
  return screen.getByRole("status", { name: "読み" }).textContent;
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("useExampleDictionary", () => {
  test.each([
    ["読み込んでいる間", () => new Promise<void>(() => {}), "読み込み中"],
    [
      "読み込めなかったとき",
      () => Promise.reject(new Error("offline")),
      "読み込み失敗",
    ],
  ])(
    "一覧を%sは、手がかりと違う読みを、漢字の無い読みと区別して示すこと",
    async (_, load, expected) => {
      vi.spyOn(wadoKaichinDictionaryFile, "load").mockImplementation(load);
      await act(async () => {
        render(<TouchableExample example={okuriganaOperationExample} />);
      });
      const initial = readReading();
      fireEvent.click(screen.getByRole("button", { name: "あ" }));
      const typed = readReading();

      expect(initial).toBe("うご漢字なし");
      expect(typed).toBe(`うごあ${expected}`);
    },
  );
});

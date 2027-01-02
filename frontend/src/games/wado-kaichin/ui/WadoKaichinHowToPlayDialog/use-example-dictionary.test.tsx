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

function pressKey(name: string): void {
  fireEvent.click(screen.getByRole("button", { name }));
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("useExampleDictionary", () => {
  test("本番の一覧を読み込めないときは、手がかりのとおりにだけ打てて、ほかの読みを「漢字なし」と見せないこと", async () => {
    vi.spyOn(wadoKaichinDictionaryFile, "load").mockRejectedValue(
      new Error("offline"),
    );
    await act(async () => {
      render(<TouchableExample example={okuriganaOperationExample} />);
    });
    pressKey("あ");
    const afterOther = readReading();
    pressKey("か行");
    pressKey("く");
    const afterHinted = readReading();

    expect(afterOther).toBe("うご漢字なし");
    expect(afterHinted).toBe("うごく");
  });
});

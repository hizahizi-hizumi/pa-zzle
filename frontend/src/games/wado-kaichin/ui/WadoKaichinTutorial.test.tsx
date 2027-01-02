import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import {
  finishTutorialIntro,
  performTutorialAction,
  startTutorial,
} from "@/games/tutorial";
import dictionaryJson from "@/games/wado-kaichin/problem/dictionary.json";
import { wadoKaichinDictionaryFile } from "@/games/wado-kaichin/problem/dictionary-file";
import { createWadoKaichinTutorial } from "@/games/wado-kaichin/tutorial/tutorial";
import { WadoKaichinTutorial } from "@/games/wado-kaichin/ui/WadoKaichinTutorial";

wadoKaichinDictionaryFile.store(dictionaryJson);

const tutorial = createWadoKaichinTutorial(wadoKaichinDictionaryFile.get());
const started = finishTutorialIntro(startTutorial(tutorial));
type Progress = typeof started;

function write(progress: Progress, kana: string): Progress {
  return performTutorialAction(tutorial, progress, {
    type: "write-reading",
    draft: { kana, pendingRomaji: "", used: false },
  });
}

function fill(progress: Progress, kana: string, kanji: string): Progress {
  return performTutorialAction(tutorial, write(progress, kana), {
    type: "place-kanji",
    kanji,
  });
}

const placedFirst = fill(started, "しな", "品");
const released = fill(fill(placedFirst, "ひと", "人"), "たい", "体");

const onStart = vi.fn();

function renderTutorial(initialProgress: Progress): void {
  render(
    <WadoKaichinTutorial
      open
      playStart={{ difficulty: "1", onStart }}
      initialProgress={initialProgress}
      onClose={vi.fn()}
    />,
  );
}

function touch(name: string): void {
  fireEvent.pointerDown(screen.getByRole("button", { name }), {
    pointerType: "touch",
  });
}

function listMarked(kind: "mark" | "pointer"): (string | null)[] {
  return [
    ...document.querySelectorAll(`button:has([data-tutorial-cue="${kind}"])`),
  ].map((button) => button.getAttribute("aria-label") ?? button.textContent);
}

function readReading(): string | null {
  return screen.getByRole("status", { name: "読み" }).textContent;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  onStart.mockClear();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("WadoKaichinTutorial", () => {
  describe("始めの手順の場合", () => {
    beforeEach(() => renderTutorial(started));

    test("先に行のキーを示し、選ぶと字のキーを示すこと", () => {
      const before = listMarked("pointer");
      touch("さ行");
      const after = listMarked("pointer");

      expect(before).toEqual(["さ行"]);
      expect(after).toEqual(["し"]);
    });

    test("ほかのキーを押すと、読みを変えずに、印を濃くし直すこと", () => {
      touch("い");
      const recalled = document.querySelector('[data-tutorial-cue="recall"]');
      const reading = readReading();

      expect(reading).toBe("");
      expect(recalled?.closest("button")?.getAttribute("aria-label")).toBe(
        "さ行",
      );
    });
  });

  test("漢字を選ばせる手順では、並んだ漢字のどれにも輪郭を付け、指は出さないこと", () => {
    renderTutorial(write(placedFirst, "ひと"));
    const marked = listMarked("mark");
    const pointed = listMarked("pointer");

    expect(marked).toEqual(["一", "人"]);
    expect(pointed).toEqual([]);
  });

  describe("手を離した後の場合", () => {
    test("印を出さず、どの文字も打てること", () => {
      renderTutorial(released);
      const marked = listMarked("mark");
      touch("い");
      const reading = readReading();

      expect(marked).toEqual([]);
      expect(reading).toBe("い");
    });

    test("「ヒント」を押すと、読みと次に押すキーを示すこと", () => {
      renderTutorial(released);
      fireEvent.click(screen.getByRole("button", { name: "ヒント" }));
      const message = screen.getByText("「もの」と読む漢字です");

      expect(message).toBeTruthy();
      expect(listMarked("pointer")).toEqual(["ま行"]);
    });

    test("答えの漢字を押すと、そろった硬貨を見せてから、プレイを始める操作を出すこと", () => {
      renderTutorial(write(released, "もの"));
      fireEvent.click(screen.getByRole("button", { name: "物" }));
      const coin = screen.getByRole("img", {
        name: /熟語は本物、動物、物質、物語$/,
      });
      act(() => {
        vi.runOnlyPendingTimers();
      });
      fireEvent.click(screen.getByRole("button", { name: /を遊ぶ$/ }));

      expect(coin).toBeTruthy();
      expect(onStart).toHaveBeenCalledOnce();
    });

    test("本番の一覧を読み込めないときは、始めから次に押すキーを示し、ほかの読みを打たせないこと", async () => {
      vi.spyOn(wadoKaichinDictionaryFile, "isLoaded").mockReturnValue(false);
      vi.spyOn(wadoKaichinDictionaryFile, "load").mockRejectedValue(
        new Error("offline"),
      );
      await act(async () => renderTutorial(released));
      const pointed = listMarked("pointer");
      touch("い");
      const reading = readReading();

      expect(pointed).toEqual(["ま行"]);
      expect(reading).toBe("たい");
    });
  });
});

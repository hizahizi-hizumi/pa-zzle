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

const tutorial = createWadoKaichinTutorial(wadoKaichinDictionaryFile.get(), {
  usesRowKeys: true,
});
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

const placedFirst = fill(started, "つき", "月");
const released = fill(fill(placedFirst, "ね", "音"), "ばん", "番");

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
      touch("た行");
      const after = listMarked("pointer");

      expect(before).toEqual(["た行"]);
      expect(after).toEqual(["つ"]);
    });

    test.each(["い", "か行"])(
      "印のほかの「%s」のキーを押すと、読みも行も変えずに、印を濃くし直すこと",
      (name) => {
        touch(name);
        const recalled = document.querySelector('[data-tutorial-cue="recall"]');
        const reading = readReading();

        const row = screen.getByRole("button", { name: "あ行" });

        expect(reading).toBe("");
        expect(row.getAttribute("aria-pressed")).toBe("true");
        expect(recalled?.closest("button")?.getAttribute("aria-label")).toBe(
          "た行",
        );
      },
    );
  });

  test("読みを打ち終えると、打つ案内から、並んだ漢字を押す案内に替わること", () => {
    renderTutorial(placedFirst);
    const before = screen.queryByText(/「ね」と打ちます/);
    touch("な行");
    touch("ね");
    const after = screen.queryByText(/「ね」と打ちます/);
    const choosing = screen.queryByText(/熟語ができる漢字を押します/);

    expect(before).not.toBeNull();
    expect(after).toBeNull();
    expect(choosing).not.toBeNull();
  });

  test("漢字を選ばせる手順では、並んだ漢字のどれにも輪郭を付け、指は出さないこと", () => {
    renderTutorial(write(placedFirst, "ね"));
    const marked = listMarked("mark");
    const pointed = listMarked("pointer");

    expect(marked).toEqual(["子", "音", "根", "値", "寝"]);
    expect(pointed).toEqual([]);
  });

  test("手順の漢字を入れると真ん中に合図を重ね、外れた漢字には重ねず、もう一度押すと印を濃くし直すこと", () => {
    renderTutorial(write(placedFirst, "ね"));
    const press = (name: string) =>
      fireEvent.click(screen.getByRole("button", { name }));
    const isAcknowledged = () =>
      document.querySelector('[data-tutorial-cue="acknowledgement"]') !== null;
    press("根");
    const afterMissed = isAcknowledged();
    press("根");
    const recalled =
      document.querySelector('[data-tutorial-cue="recall"]') !== null;
    press("音");
    const afterCorrect = isAcknowledged();

    expect([afterMissed, recalled, afterCorrect]).toEqual([false, true, true]);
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
      const message = screen.getByText(/「ひ」と読む漢字が入ります/);

      expect(message).toBeTruthy();
      expect(listMarked("pointer")).toEqual(["は行"]);
    });

    test("「ヒント」の後に違う漢字を入れても、外れた所と入る漢字の読みを言い、次に押す所を示し続けること", () => {
      renderTutorial(released);
      fireEvent.click(screen.getByRole("button", { name: "ヒント" }));
      touch("は行");
      touch("ひ");
      fireEvent.click(screen.getByRole("button", { name: "火" }));
      const missed = screen.getByText(/「火」では「本」「平」の/);
      const reading = screen.getByText(/「ひ」と読む漢字が入ります/);
      const cued = document.querySelector('[data-tutorial-cue="mark"]');

      expect(missed).toBeTruthy();
      expect(reading).toBeTruthy();
      expect(cued).not.toBeNull();
    });

    test("答えの漢字を押すと、そろった硬貨を見せてから、プレイを始める操作を出すこと", () => {
      renderTutorial(write(released, "にち"));
      fireEvent.click(screen.getByRole("button", { name: "日" }));
      const coin = screen.getByRole("img", {
        name: /熟語は本日、平日、日曜、日付$/,
      });
      act(() => {
        vi.runOnlyPendingTimers();
      });
      fireEvent.click(screen.getByRole("button", { name: /を遊ぶ$/ }));

      expect(coin).toBeTruthy();
      expect(onStart).toHaveBeenCalledOnce();
    });

    test("本番の一覧を読み込めないときは、始めから次に押すキーを示し、ほかの読みを打たせず、外れた漢字には一言を返すこと", async () => {
      vi.spyOn(wadoKaichinDictionaryFile, "isLoaded").mockReturnValue(false);
      vi.spyOn(wadoKaichinDictionaryFile, "load").mockRejectedValue(
        new Error("offline"),
      );
      await act(async () => renderTutorial(released));
      const pointed = listMarked("pointer");
      touch("い");
      const reading = readReading();

      touch("は行");
      touch("ひ");
      fireEvent.click(screen.getByRole("button", { name: "火" }));
      const missed = screen.getByText(/「火」では「本」「平」の/);

      expect(pointed).toEqual(["は行"]);
      expect(reading).toBe("ばん");
      expect(missed).toBeTruthy();
    });
  });
});

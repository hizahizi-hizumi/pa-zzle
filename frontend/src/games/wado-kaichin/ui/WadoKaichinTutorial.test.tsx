import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import {
  completeTutorial,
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

function press(name: string | RegExp): void {
  fireEvent.click(screen.getByRole("button", { name }));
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

  test("漢字を選ばせる手順では、並んだ漢字のどれにも輪郭を付け、指は出さないこと", () => {
    renderTutorial(write(placedFirst, "ね"));
    const marked = listMarked("mark");
    const pointed = listMarked("pointer");

    expect(marked).toEqual(["子", "音", "根", "値", "寝"]);
    expect(pointed).toEqual([]);
  });

  describe("漢字を選ばせる手順で漢字を押した場合", () => {
    const isAcknowledged = () =>
      document.querySelector('[data-tutorial-cue="acknowledgement"]') !== null;

    test.each([
      ["手順の漢字には、真ん中に合図を重ねる", "音", true],
      ["外れた漢字には、合図を重ねない", "根", false],
    ])("%sこと", (_, kanji, expected) => {
      renderTutorial(write(placedFirst, "ね"));
      press(kanji);
      const acknowledged = isAcknowledged();

      expect(acknowledged).toBe(expected);
    });

    test("もう入っている外れた漢字には、印を濃くし直すこと", () => {
      renderTutorial(fill(placedFirst, "ね", "根"));
      press("根");
      const recalled = document.querySelector('[data-tutorial-cue="recall"]');

      expect(recalled).not.toBeNull();
    });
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

    describe("「ヒント」を押した場合", () => {
      function renderHinted(progress: Progress): void {
        renderTutorial(progress);
        press("ヒント");
      }

      test("読みと次に押すキーを示すこと", () => {
        renderHinted(released);
        const message = screen.getByText(/「ひ」と読む漢字が入ります/);

        expect(message).toBeTruthy();
        expect(listMarked("pointer")).toEqual(["は行"]);
      });

      test("違う漢字を入れても、入る漢字の読みと、選ぶ漢字の印を残すこと", () => {
        renderHinted(write(released, "ひ"));
        press("火");
        const reading = screen.queryByText(/「ひ」と読む漢字が入ります/);
        const marks = document.querySelectorAll('[data-tutorial-cue="mark"]');

        expect(reading).not.toBeNull();
        expect(marks.length).toBeGreaterThan(0);
      });
    });

    test("答えの漢字を押すと、そろった硬貨を見せること", () => {
      renderTutorial(write(released, "にち"));
      press("日");
      const coin = screen.queryByRole("img", {
        name: /熟語は本日、平日、日曜、日付$/,
      });

      expect(coin).not.toBeNull();
    });

    test("そろった硬貨を見せ終えると、プレイを始める操作を出すこと", () => {
      renderTutorial(fill(released, "にち", "日"));
      act(() => {
        vi.runOnlyPendingTimers();
      });
      const startPlay = screen.queryByRole("button", { name: /を遊ぶ$/ });

      expect(startPlay).not.toBeNull();
    });

    test("プレイを始める操作を押すと、プレイを始めること", () => {
      renderTutorial(completeTutorial(fill(released, "にち", "日")));
      press(/を遊ぶ$/);

      expect(onStart).toHaveBeenCalledOnce();
    });
  });

  describe("本番の一覧を読み込めない場合", () => {
    beforeEach(async () => {
      vi.spyOn(wadoKaichinDictionaryFile, "isLoaded").mockReturnValue(false);
      vi.spyOn(wadoKaichinDictionaryFile, "load").mockRejectedValue(
        new Error("offline"),
      );
      await act(async () => renderTutorial(released));
    });

    test("手を離した後は、「ヒント」を押さなくても、次に押すキーを示すこと", () => {
      const pointed = listMarked("pointer");

      expect(pointed).toEqual(["は行"]);
    });

    test("示したキーのほかを押しても、読みを変えないこと", () => {
      touch("い");
      const reading = readReading();

      expect(reading).toBe("ばん");
    });
  });
});

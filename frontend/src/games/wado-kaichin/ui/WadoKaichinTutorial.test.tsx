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
import { wadoKaichinTutorial } from "@/games/wado-kaichin/tutorial/tutorial";
import { WadoKaichinTutorial } from "@/games/wado-kaichin/ui/WadoKaichinTutorial";

const started = finishTutorialIntro(startTutorial(wadoKaichinTutorial));
type Progress = typeof started;

function write(progress: Progress, kana: string): Progress {
  return performTutorialAction(wadoKaichinTutorial, progress, {
    type: "write-reading",
    draft: { kana, pendingRomaji: "", used: false },
  });
}

const firstWritten = write(started, "おお");
const tried = performTutorialAction(wadoKaichinTutorial, firstWritten, {
  type: "place-kanji",
  kanji: "大",
});
const lastWritten = write(tried, "せい");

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

/** 指の付いた所。 */
function readPointed(): string | null {
  const button = document
    .querySelector('[data-tutorial-cue="pointer"]')
    ?.closest("button");
  return button?.getAttribute("aria-label") ?? button?.textContent ?? null;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  onStart.mockClear();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("WadoKaichinTutorial", () => {
  describe("始めの手順の場合", () => {
    beforeEach(() => renderTutorial(started));

    test("次に押すキーを示し、ほかのキーを押しても読みを変えないこと", () => {
      fireEvent.pointerDown(screen.getByRole("button", { name: "い" }), {
        pointerType: "touch",
      });
      const reading = screen.getByRole("status", { name: "読み" });

      expect(readPointed()).toBe("お");
      expect(reading.textContent).toBe("");
    });
  });

  describe("次に押すキーが別の行にある場合", () => {
    beforeEach(() => renderTutorial(tried));

    test("先に行のキーを示し、選ぶと字のキーを示すこと", () => {
      const before = readPointed();
      fireEvent.pointerDown(screen.getByRole("button", { name: "さ行" }), {
        pointerType: "touch",
      });
      const after = readPointed();

      expect(before).toBe("さ行");
      expect(after).toBe("せ");
    });
  });

  describe("最後の読みを打ち終えた場合", () => {
    beforeEach(() => renderTutorial(lastWritten));

    test("示した漢字を選ぶと、そろった硬貨を見せてから、プレイを始める操作を出すこと", () => {
      fireEvent.click(screen.getByRole("button", { name: "生" }));
      const coin = screen.getByRole("img", {
        name: /熟語は人生、学生、生命、生物$/,
      });
      act(() => {
        vi.runOnlyPendingTimers();
      });
      const message = screen.getByText("4つとも熟語になりました");

      expect(coin).toBeTruthy();
      expect(message).toBeTruthy();
    });
  });
});

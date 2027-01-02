import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";

import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import { TSUME_REVERSI_WHITE_MOVE_DELAY_MS } from "@/games/tsume-reversi/play/use-tsume-reversi-play";
import {
  choiceExample,
  completionRuleExample,
  cornerExample,
  flipRuleExample,
  passRuleExample,
  placementOperationExample,
  replyRuleExample,
  type TsumeReversiHowToPlayExample,
} from "@/games/tsume-reversi/ui/TsumeReversiHowToPlayDialog/figure-boards";
import { TouchableExample } from "@/games/tsume-reversi/ui/TsumeReversiHowToPlayDialog/TouchableExample";
import { playSound } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({
  REPEATED_SOUND_VARIATION: {},
  defineSoundEffect: (url: string) => ({ url }),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
}));

function renderExample(example: TsumeReversiHowToPlayExample) {
  render(
    <HowToPlayExamplePanel resettable>
      <TouchableExample example={example} />
    </HowToPlayExamplePanel>,
  );
}

function getCell(position: string): HTMLElement {
  return screen.getByRole("button", { name: new RegExp(`^${position} `) });
}

function listCellsWith(selector: string): (string | undefined)[] {
  return screen
    .getAllByRole("button")
    .filter((button) => button.querySelector(selector))
    .map((button) => button.getAttribute("aria-label")?.split(" ")[0]);
}

const hintSelector = "[data-how-to-play-press-hint]";

/** 例の下に見えている言葉。 */
function listShownCaptions(): (string | null)[] {
  return Array.from(
    document.querySelectorAll("[data-how-to-play-caption-layer]"),
  )
    .filter(
      (layer) =>
        layer.closest("[aria-hidden='true']") === null &&
        layer.querySelector("[data-how-to-play-caption-layer]") === null,
    )
    .map((layer) => layer.textContent);
}

function countStones(stone: string): number {
  return screen.queryAllByRole("button", { name: new RegExp(`${stone}$`) })
    .length;
}

function waitForReply(): void {
  act(() => {
    vi.advanceTimersByTime(TSUME_REVERSI_WHITE_MOVE_DELAY_MS);
  });
}

function listPlayedSounds(): (string | undefined)[] {
  return vi
    .mocked(playSound)
    .mock.calls.map(([sound]) => sound.url.match(/([a-z-]+)[-\d]*\.flac/)?.[1]);
}

afterEach(() => {
  cleanup();
  vi.mocked(playSound).mockClear();
  vi.useRealTimers();
});

describe("TouchableExample", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  });

  describe("はさみ方の例の場合", () => {
    beforeEach(() => {
      renderExample(flipRuleExample);
    });

    test("触る前は、置けるマスに ✓、置けないマスに ✕ を付け、置けるマスだけを指すこと", () => {
      const allowed = listCellsWith("[data-how-to-play-verdict-mark=allowed]");
      const disallowed = listCellsWith(
        "[data-how-to-play-verdict-mark=disallowed]",
      );

      expect(allowed).toEqual(["2行5列"]);
      expect(disallowed).toEqual(["4行4列"]);
      expect(listCellsWith(hintSelector)).toEqual(["2行5列"]);
    });

    test("置けないマスを押すと、盤を変えずに本番の置けない音を鳴らし、元に戻すボタンを使えないままにすること", () => {
      fireEvent.click(getCell("4行4列"));

      const reset = screen.getByLabelText("例を元に戻す");

      expect(countStones("黒")).toBe(2);
      expect(listPlayedSounds()).toEqual(["rejected"]);
      expect(reset.hasAttribute("disabled")).toBe(true);
    });

    test("指したマスに置いた後、元に戻すボタンで、最初の盤と指すマスに戻ること", () => {
      fireEvent.click(getCell("2行5列"));
      const placedWhites = countStones("白");
      fireEvent.click(screen.getByLabelText("例を元に戻す"));

      const restoredWhites = countStones("白");

      expect(placedWhites).toBe(0);
      expect(restoredWhites).toBe(3);
      expect(listCellsWith(hintSelector)).toEqual(["2行5列"]);
    });
  });

  describe("完成の例の場合", () => {
    beforeEach(() => {
      renderExample(completionRuleExample);
    });

    test("途中から、白が無くなると完成に変わり、クリア音を鳴らさないこと", () => {
      const captions = [listShownCaptions()];
      fireEvent.click(getCell("4行6列"));
      captions.push(listShownCaptions());
      act(() => {
        vi.runOnlyPendingTimers();
      });

      expect(captions).toEqual([["途中"], ["完成"]]);
      expect(listPlayedSounds()).not.toContain("all-black");
    });
  });

  describe("打ち返しの例の場合", () => {
    beforeEach(() => {
      renderExample(replyRuleExample);
    });

    test("白が打ち返すまで次のマスを指さず、その間に押しても黒を置かないこと", () => {
      fireEvent.click(getCell("6行2列"));
      const hintsWhileWaiting = listCellsWith(hintSelector);
      const blacks = countStones("黒");
      fireEvent.click(getCell("5行1列"));
      const blacksAfterPress = countStones("黒");
      waitForReply();

      const hints = listCellsWith(hintSelector);

      expect(hintsWhileWaiting).toEqual([]);
      expect(blacksAfterPress).toBe(blacks);
      expect(hints).toEqual(["5行1列"]);
    });
  });

  describe("休みの例の場合", () => {
    beforeEach(() => {
      renderExample(passRuleExample);
    });

    test("白の打てるマスが無くなると、白は休みと添え、続けて黒を置くマスを指すこと", () => {
      const captions = [listShownCaptions()];
      fireEvent.click(getCell("1行4列"));
      captions.push(listShownCaptions());

      const hints = listCellsWith(hintSelector);

      expect(captions).toEqual([[], ["白は休み"]]);
      expect(hints).toEqual(["6行4列"]);
    });
  });

  describe("マスの選び方の例の場合", () => {
    beforeEach(() => {
      renderExample(choiceExample);
    });

    test("✕ のマスに置くと、白が打ち返し、印と指すマスを消すこと", () => {
      fireEvent.click(getCell("2行6列"));
      waitForReply();

      const captions = listShownCaptions();

      expect(captions).toEqual(["白が打ち返した"]);
      expect(listCellsWith("[data-how-to-play-verdict-mark]")).toEqual([]);
      expect(listCellsWith(hintSelector)).toEqual([]);
    });

    test("✓ のマスに置くと、白は休みと添えること", () => {
      fireEvent.click(getCell("4行1列"));

      const captions = listShownCaptions();

      expect(captions).toEqual(["白は休み"]);
    });
  });

  describe("角の例の場合", () => {
    beforeEach(() => {
      renderExample(cornerExample);
    });

    test("白に角を取られると、完成できないと示し、残った白を本番と同じに囲むこと", () => {
      fireEvent.click(getCell("1行2列"));
      waitForReply();
      const captions = listShownCaptions();
      act(() => {
        vi.runOnlyPendingTimers();
      });

      const surrounded = listCellsWith("[data-remaining-stone]");

      expect(captions).toEqual(["完成できない"]);
      expect(surrounded).toHaveLength(countStones("白"));
    });
  });

  describe("置き方の例の場合", () => {
    beforeEach(() => {
      renderExample(placementOperationExample);
    });

    test("指したマスに置くと、次に打つ石が白に替わること", () => {
      const before = document.querySelector("[data-turn-side]");
      const sides = [before?.getAttribute("data-turn-side")];
      fireEvent.click(getCell("3行2列"));
      sides.push(before?.getAttribute("data-turn-side"));

      expect(sides).toEqual(["black", "white"]);
    });
  });
});

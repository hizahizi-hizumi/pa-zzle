import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";

import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import { TSUME_REVERSI_WHITE_MOVE_DELAY_MS } from "@/games/tsume-reversi/play/use-tsume-reversi-play";
import { parseTsumeReversiBoard } from "@/games/tsume-reversi/puzzle/board-notation";
import {
  blackPassRuleExample,
  choiceExample,
  completionRuleExample,
  cornerExample,
  flipRuleExample,
  placementOperationExample,
  replyRuleExample,
  type TsumeReversiHowToPlayExample,
  whitePassRuleExample,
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

/** 黒の裏返りの音が鳴り終え、白がまだ置かない間。 */
const BLACK_FLIPPED_MS = TSUME_REVERSI_WHITE_MOVE_DELAY_MS / 2;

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

/** 例の下に見えている ✓ / ✕。 */
function listShownMarks(): (string | null)[] {
  return Array.from(
    document.querySelectorAll(
      "[data-how-to-play-caption-layer] [data-how-to-play-verdict-mark]",
    ),
  )
    .filter((mark) => mark.closest("[aria-hidden='true'].invisible") === null)
    .map((mark) => mark.getAttribute("data-how-to-play-verdict-mark"));
}

/** 例の下に見えている凡例の、印と言葉の組。 */
function readLegend(): string[] {
  return Array.from(
    document.querySelectorAll(
      "[data-how-to-play-caption-layer=both] [data-how-to-play-verdict-mark]",
    ),
  ).map(
    (mark) =>
      `${mark.getAttribute("data-how-to-play-verdict-mark") === "allowed" ? "✓" : "✕"}${mark.parentElement?.parentElement?.textContent}`,
  );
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

/** 裏返りと休みの揺れが終わるまで待つ。白が置くまでの間より短い。 */
function waitForMotions(): void {
  act(() => {
    vi.advanceTimersByTime(TSUME_REVERSI_WHITE_MOVE_DELAY_MS - 1);
  });
}

function listPlayedSounds(): (string | undefined)[] {
  return vi
    .mocked(playSound)
    .mock.calls.map(
      ([sound]) => sound.url.match(/([a-z-]+?)(?:-\d+)?\.flac/)?.[1],
    );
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
      expect(readLegend()).toEqual(["✓置ける", "✕置けない"]);
    });

    test("石のあるマスを押しても、何も返さないこと", () => {
      fireEvent.click(getCell("2行2列"));

      const sounds = listPlayedSounds();

      expect(sounds).toEqual([]);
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
      const placedCaptions = listShownCaptions();
      const placedMarks = listShownMarks();
      fireEvent.click(screen.getByLabelText("例を元に戻す"));

      const restoredWhites = countStones("白");

      expect(placedWhites).toBe(0);
      expect(placedCaptions).toEqual(["置けた"]);
      expect(placedMarks).toEqual(["allowed"]);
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
      expect(listShownMarks()).toEqual(["allowed"]);
      expect(listPlayedSounds()).not.toContain("all-black");
    });
  });

  describe("白の番の例の場合", () => {
    beforeEach(() => {
      renderExample(replyRuleExample);
    });

    test("白が置くまで次のマスを指さず、その間に押しても黒を置かないこと", () => {
      fireEvent.click(getCell("6行5列"));
      const hintsWhileWaiting = listCellsWith(hintSelector);
      const blacks = countStones("黒");
      fireEvent.click(getCell("5行2列"));
      const blacksAfterPress = countStones("黒");
      waitForReply();
      const hintsWhileFlipping = listCellsWith(hintSelector);
      waitForMotions();

      const hints = listCellsWith(hintSelector);

      expect(hintsWhileWaiting).toEqual([]);
      expect(blacksAfterPress).toBe(blacks);
      expect(hintsWhileFlipping).toEqual([]);
      expect(hints).toEqual(["5行2列"]);
    });

    test("黒と白の石を置くたびに、本番と同じ音を鳴らすこと", () => {
      fireEvent.click(getCell("6行5列"));
      const soundsOnBlack = listPlayedSounds();
      waitForReply();

      const sounds = listPlayedSounds();

      expect(soundsOnBlack).toContain("placed");
      expect(sounds.filter((sound) => sound === "placed")).toHaveLength(2);
    });

    test("白が置く前に例を元に戻すと、後から白が置かないこと", () => {
      const initialWhites = countStones("白");
      fireEvent.click(getCell("6行5列"));
      fireEvent.click(screen.getByLabelText("例を元に戻す"));
      waitForReply();

      const whites = countStones("白");

      expect(whites).toBe(initialWhites);
    });

    test("白が置く前に例が隠れると、盤は進め、音を鳴らさないこと", () => {
      fireEvent.click(getCell("6行5列"));
      act(() => {
        vi.advanceTimersByTime(BLACK_FLIPPED_MS);
      });
      vi.mocked(playSound).mockClear();
      document.body.style.visibility = "hidden";
      waitForReply();
      document.body.style.visibility = "";

      const sounds = listPlayedSounds();

      expect(sounds).toEqual([]);
      expect(listCellsWith(hintSelector)).toEqual(["5行2列"]);
    });
  });

  describe("白の休みの例の場合", () => {
    beforeEach(() => {
      renderExample(whitePassRuleExample);
    });

    test.each([
      ["1行4列", "6行4列"],
      ["6行4列", "1行4列"],
    ])(
      "%sに置くと、白は休みと添え、休みの揺れが終わってから残りのマスを指すこと",
      (pressed, remaining) => {
        fireEvent.click(getCell(pressed));
        const captions = listShownCaptions();
        const hintsWhileMoving = listCellsWith(hintSelector);
        waitForMotions();

        expect(captions).toEqual(["白は休み"]);
        expect(hintsWhileMoving).toEqual([]);
        expect(listCellsWith(hintSelector)).toEqual([remaining]);
      },
    );
  });

  describe("黒の休みの例の場合", () => {
    beforeEach(() => {
      renderExample(blackPassRuleExample);
    });

    test("黒が置けなくなると、黒は休みと添え、白が続けて置いた後も残すこと", () => {
      fireEvent.click(getCell("6行4列"));
      waitForReply();
      const captions = [listShownCaptions()];
      waitForReply();
      captions.push(listShownCaptions());
      waitForMotions();

      const hints = listCellsWith(hintSelector);

      expect(captions).toEqual([["黒は休み"], ["黒は休み"]]);
      expect(hints).toEqual(["6行6列"]);
    });
  });

  describe("マスの選び方の例の場合", () => {
    beforeEach(() => {
      renderExample(choiceExample);
    });

    test("触る前は、白が休みになるマスに ✓、白が置けるマスに ✕ を付け、✓ のマスを指すこと", () => {
      const allowed = listCellsWith("[data-how-to-play-verdict-mark=allowed]");
      const disallowed = listCellsWith(
        "[data-how-to-play-verdict-mark=disallowed]",
      );

      expect(allowed).toEqual(["4行1列"]);
      expect(disallowed).toEqual(["2行6列"]);
      expect(listCellsWith(hintSelector)).toEqual(["4行1列"]);
      expect(readLegend()).toEqual(["✓白は休み", "✕白が置ける"]);
    });

    test("✕ のマスに置くと、白に角を取られて完成できないと示し、印と指すマスを消すこと", () => {
      fireEvent.click(getCell("2行6列"));
      waitForReply();

      const captions = listShownCaptions();

      expect(captions).toEqual(["完成できない"]);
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

    test("触る前は、角を取られないマスに ✓、取られるマスに ✕ を付け、✓ のマスを指すこと", () => {
      const allowed = listCellsWith("[data-how-to-play-verdict-mark=allowed]");
      const disallowed = listCellsWith(
        "[data-how-to-play-verdict-mark=disallowed]",
      );

      expect(allowed).toEqual(["1行6列"]);
      expect(disallowed).toEqual(["1行2列"]);
      expect(listCellsWith(hintSelector)).toEqual(["1行6列"]);
      expect(readLegend()).toEqual(["✓角を取られない", "✕角を取られる"]);
    });

    test("✓ のマスに置くと、角を取られずに、残りのマスを指すこと", () => {
      fireEvent.click(getCell("1行6列"));
      waitForMotions();

      const captions = listShownCaptions();

      expect(captions).toEqual(["白は休み"]);
      expect(listCellsWith(hintSelector)).toEqual(["1行2列"]);
    });

    test("✕ のマスに置くと、完成できないと示し、残った白を本番と同じに囲み、本番と同じ音を鳴らすこと", () => {
      fireEvent.click(getCell("1行2列"));
      waitForReply();
      const captions = listShownCaptions();
      const marks = listShownMarks();
      act(() => {
        vi.runOnlyPendingTimers();
      });

      const surrounded = listCellsWith("[data-remaining-stone]");

      expect(captions).toEqual(["完成できない"]);
      expect(marks).toEqual(["disallowed"]);
      expect(surrounded).toHaveLength(countStones("白"));
      expect(listPlayedSounds()).toContain("whites-remained");
    });
  });

  describe("黒も白も置けなくなった例の場合", () => {
    const stuckAfterOneMove = {
      initialBoard: parseTsumeReversiBoard(
        "BBBBBB/BBBBBB/BBBBBB/BBBBBB/BBWW.B/BB.W..",
      ),
      hintCellIndices: [],
      topic: "turns",
    } as const satisfies TsumeReversiHowToPlayExample;

    beforeEach(() => {
      renderExample(stuckAfterOneMove);
      fireEvent.click(getCell("5行5列"));
    });

    test("残った白を囲んだ後に石のあるマスを押しても、本番と同じ置けない音を返すこと", () => {
      waitForMotions();
      vi.mocked(playSound).mockClear();
      fireEvent.click(getCell("1行1列"));

      const surrounded = listCellsWith("[data-remaining-stone]");

      expect(surrounded).toHaveLength(countStones("白"));
      expect(listPlayedSounds()).toEqual(["rejected"]);
    });
  });

  describe("最後の白を変える例の場合", () => {
    const clearedByOneMove = {
      initialBoard: parseTsumeReversiBoard(
        "BBW.../....../....../....../....../......",
      ),
      hintCellIndices: [3],
      topic: "turns",
    } as const satisfies TsumeReversiHowToPlayExample;

    beforeEach(() => {
      renderExample(clearedByOneMove);
    });

    test("全部黒にすると、完成と示すこと", () => {
      fireEvent.click(getCell("1行4列"));

      const captions = listShownCaptions();

      expect(captions).toEqual(["完成"]);
      expect(listShownMarks()).toEqual(["allowed"]);
    });
  });

  describe("置き方の例の場合", () => {
    beforeEach(() => {
      renderExample(placementOperationExample);
    });

    test("指したマスに置くと、次に置く石が白に替わり、白が置いた後に黒に戻ること", () => {
      const turnStone = document.querySelector("[data-turn-side]");
      const sides = [turnStone?.getAttribute("data-turn-side")];
      fireEvent.click(getCell("1行2列"));
      sides.push(turnStone?.getAttribute("data-turn-side"));
      waitForReply();
      sides.push(turnStone?.getAttribute("data-turn-side"));

      expect(sides).toEqual(["black", "white", "black"]);
    });

    test("はさめないマスを押すと、置けない音を鳴らし、次に置けるまで指すのをやめること", () => {
      fireEvent.click(getCell("1行1列"));

      const hints = listCellsWith(hintSelector);

      expect(listPlayedSounds()).toEqual(["rejected"]);
      expect(hints).toEqual([]);
    });
  });
});

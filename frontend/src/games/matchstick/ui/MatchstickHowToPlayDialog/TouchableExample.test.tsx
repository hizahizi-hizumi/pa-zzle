import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import {
  incompleteExamples,
  limitExample,
  type MatchstickHowToPlayExample,
  moveExample,
  plusExample,
  replaceExample,
} from "@/games/matchstick/ui/MatchstickHowToPlayDialog/figure-boards";
import { TouchableExample } from "@/games/matchstick/ui/MatchstickHowToPlayDialog/TouchableExample";
import { playSound } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({
  REPEATED_SOUND_VARIATION: {},
  defineSoundEffect: (url: string) => ({ url }),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
}));

function press(...names: string[]): void {
  for (const name of names) {
    fireEvent.click(screen.getByRole("button", { name }));
  }
}

function listPlayedSounds(): (string | undefined)[] {
  return vi
    .mocked(playSound)
    .mock.calls.map(([sound]) => sound.url.match(/([\w-]+)\.flac/)?.[1]);
}

afterEach(() => {
  cleanup();
  vi.mocked(playSound).mockClear();
});

const resetLabel = "例を元に戻す";

/** 次に押す所の手がかりが付いた、棒かへこんだ場所の名前。 */
function getHintedTargetName(): string | null {
  return (
    document
      .querySelector("[data-how-to-play-press-hint]")
      ?.closest("button")
      ?.getAttribute("aria-label") ?? null
  );
}

function renderExample(
  example: MatchstickHowToPlayExample,
  incompleteReason?: string,
): void {
  render(
    <HowToPlayExamplePanel resettable>
      <TouchableExample example={example} incompleteReason={incompleteReason} />
    </HowToPlayExamplePanel>,
  );
}

function hasCaption(name: string): boolean {
  return screen.queryByRole("figure", { name }) !== null;
}

describe("TouchableExample", () => {
  // 手がかりどおりに動かすと完成することは、例ごとに `listSolvingFigures` のテストで確かめる。
  const startCaptions = [
    ["2本動かす", limitExample, "あと2本"],
    ["1本動かす", plusExample, "あと1本"],
    ["本数を使い切った所から始める", replaceExample, "あと0本"],
  ] as const;

  test.each(startCaptions)(
    "%s例は、触る前に、動かせる残りの本数を見せること",
    (_, example, caption) => {
      renderExample(example);

      const shown = hasCaption(caption);

      expect(shown).toBe(true);
    },
  );

  describe("1本動かす例の場合", () => {
    beforeEach(() => {
      renderExample(moveExample);
    });

    test("手がかりの棒を手がかりの場所に置くと、完成と見せて、手がかりを消すこと", () => {
      press(getHintedTargetName()!);
      press(getHintedTargetName()!);

      const solved = hasCaption("完成");
      const hinted = getHintedTargetName();

      expect(solved).toBe(true);
      expect(hinted).toBeNull();
    });

    test("手がかりの棒をへこんだ場所に置くと、置く音だけを鳴らし、クリアの音を鳴らさないこと", () => {
      press("3文字目 右下の棒", "3文字目 左下のへこんだ場所");

      const sounds = listPlayedSounds();

      expect(sounds).toEqual(["placed"]);
    });

    test("違う場所に置いても、正しくないとは言わず、動かせる本数だけを見せること", () => {
      press("3文字目 右下の棒", "3文字目 左上のへこんだ場所");

      const shown = hasCaption("あと0本");

      expect(shown).toBe(true);
    });

    test("動かした棒をもとの場所に戻すと、動かせる本数も戻ること", () => {
      press(
        "3文字目 右下の棒",
        "3文字目 左上のへこんだ場所",
        "3文字目 左上の棒",
        "3文字目 右下のへこんだ場所",
      );

      const shown = hasCaption("あと1本");

      expect(shown).toBe(true);
    });

    test("棒を動かした後に元に戻すと、触る前の盤面と手がかりに戻ること", () => {
      const resetButton = screen.getByRole<HTMLButtonElement>("button", {
        name: resetLabel,
      });
      const disabledBefore = resetButton.disabled;
      press("3文字目 右下の棒", "3文字目 左下のへこんだ場所", resetLabel);

      const shown = hasCaption("あと1本");
      const hinted = getHintedTargetName();

      expect(disabledBefore).toBe(true);
      expect(shown).toBe(true);
      expect(hinted).toBe("3文字目 右下の棒");
    });
  });

  describe("本数を使い切って外した盤面から始める例の場合", () => {
    beforeEach(() => {
      renderExample(replaceExample);
    });

    test("動かしていない棒を押すと、持たずに、持ち上がらない音を鳴らし、手がかりを残すこと", () => {
      press("1文字目 上の棒");

      const sounds = listPlayedSounds();
      const places = screen.queryAllByRole("button", { name: /へこんだ場所$/ });
      const hinted = getHintedTargetName();

      expect(sounds).toEqual(["refused"]);
      expect(places).toEqual([]);
      expect(hinted).toBe("5文字目 左下の棒");
    });

    test("動かしていない棒を押すと、棒と残りの本数へ目を向けさせること", () => {
      const animate = vi.fn<Element["animate"]>(
        () => ({ cancel: vi.fn() }) as unknown as Animation,
      );
      Element.prototype.animate = animate;
      press("1文字目 上の棒");

      const animatedTexts = animate.mock.contexts.map(
        (element) => (element as Element).textContent,
      );
      Reflect.deleteProperty(Element.prototype, "animate");

      expect(animatedTexts).toContain("0本");
      expect(animatedTexts).toContain("");
    });
  });

  describe("2本動かす例で、動かした棒を持ち直した場合", () => {
    test("手がかりと持った棒が同じ場所でも、指の送りを止める所を1つにすること", () => {
      renderExample(limitExample);
      press(
        "5文字目 上の棒",
        "5文字目 右上のへこんだ場所",
        "5文字目 下の棒",
        "2文字目 下の横のへこんだ場所",
        "5文字目 右上の棒",
      );

      const locks = [
        ...document.querySelectorAll<HTMLElement>(
          "[data-matchstick-touch-lock]",
        ),
      ].map(({ style }) => `${style.left}:${style.top}`);

      expect(locks).toHaveLength(new Set(locks).size);
    });
  });

  describe("完成しない形を見せる例の場合", () => {
    test.each(incompleteExamples)(
      "触る前は、完成しないことと「$reason」を見せ、手がかりを付けないこと",
      ({ example, reason }) => {
        renderExample(example, reason);

        const shown = hasCaption(`完成しない・${reason}`);
        const hinted = getHintedTargetName();

        expect(shown).toBe(true);
        expect(hinted).toBeNull();
      },
    );

    test("棒を動かすと、触る前の形のわけを消し、動かせる本数を見せること", () => {
      const { example, reason } = incompleteExamples[0];
      renderExample(example, reason);
      press("1文字目 右下の棒", "1文字目 左下のへこんだ場所");

      const shown = hasCaption("あと0本");

      expect(shown).toBe(true);
    });
  });
});

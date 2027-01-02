import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import {
  incompleteExamples,
  type MatchstickHowToPlayExample,
  moveExample,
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

describe("TouchableExample", () => {
  describe("1本動かす例の場合", () => {
    beforeEach(() => {
      renderExample(moveExample);
    });

    test("触る前は途中とし、動かせる本数を添えること", () => {
      const example = screen.queryByRole("figure", { name: /^途中.*あと1本$/ });

      expect(example).not.toBeNull();
    });

    test("手がかりの棒をへこんだ場所に置くと、完成とし、置く音だけを鳴らすこと", () => {
      press("3文字目 右下の棒", "3文字目 左下の置き場所");

      const example = screen.queryByRole("figure", { name: /^完成.*あと0本$/ });
      const sounds = listPlayedSounds();

      expect(example).not.toBeNull();
      expect(sounds).toEqual(["placed"]);
    });

    test("次に押す棒と場所に手がかりを付け、完成したら消すこと", () => {
      const hinted = [getHintedTargetName()];
      press("3文字目 右下の棒");
      hinted.push(getHintedTargetName());
      press("3文字目 左下の置き場所");
      hinted.push(getHintedTargetName());

      expect(hinted).toEqual([
        "3文字目 右下の棒",
        "3文字目 左下の置き場所",
        null,
      ]);
    });

    test("違う場所に置くと、完成しないとすること", () => {
      press("3文字目 右下の棒", "3文字目 左上の置き場所");

      const example = screen.queryByRole("figure", {
        name: /^完成しない.*あと0本$/,
      });

      expect(example).not.toBeNull();
    });

    test("動かした棒をもとの場所に戻すと、動かせる本数も戻ること", () => {
      press(
        "3文字目 右下の棒",
        "3文字目 左上の置き場所",
        "3文字目 左上の棒",
        "3文字目 右下の置き場所",
      );

      const example = screen.queryByRole("figure", { name: /^途中.*あと1本$/ });

      expect(example).not.toBeNull();
    });
  });

  describe("本数を使い切って外した盤面から始める例の場合", () => {
    beforeEach(() => {
      renderExample(replaceExample);
    });

    test("触る前から、完成しないとすること", () => {
      const example = screen.queryByRole("figure", {
        name: /^完成しない.*あと0本$/,
      });

      expect(example).not.toBeNull();
    });

    test("動かしていない棒を押すと、持たずに、持ち上がらない音を鳴らすこと", () => {
      press("1文字目 上の棒");

      const sounds = listPlayedSounds();
      const places = screen.queryAllByRole("button", { name: /置き場所$/ });

      expect(sounds).toEqual(["refused"]);
      expect(places).toEqual([]);
    });

    test("動かした棒を正しい場所に置き直すと、完成とすること", () => {
      press("5文字目 左下の棒", "1文字目 左上の置き場所");

      const example = screen.queryByRole("figure", { name: /^完成.*あと0本$/ });

      expect(example).not.toBeNull();
    });
  });

  describe("完成しない形を見せる例の場合", () => {
    const { example: twoEquals, reason } = incompleteExamples[0];

    beforeEach(() => {
      renderExample(twoEquals, reason);
    });

    test("触る前から完成しないとし、わけを添えること", () => {
      const example = screen.queryByRole("figure", {
        name: `完成しない・${reason}`,
      });

      expect(example).not.toBeNull();
    });

    test("棒を動かすと、触る前の形のわけを消すこと", () => {
      press("1文字目 右下の棒", "1文字目 左下の置き場所");

      const shownReason = screen.queryByText(reason);

      expect(shownReason).toBeNull();
    });
  });

  describe("元に戻すボタン", () => {
    beforeEach(() => {
      renderExample(moveExample);
    });

    test("棒を動かす前は押せないこと", () => {
      const resetButton = screen.getByRole<HTMLButtonElement>("button", {
        name: resetLabel,
      });

      expect(resetButton.disabled).toBe(true);
    });

    test("棒を動かした後に押すと、触る前の盤面に戻すこと", () => {
      press("3文字目 右下の棒", "3文字目 左下の置き場所", resetLabel);

      const example = screen.queryByRole("figure", { name: /^途中.*あと1本$/ });

      expect(example).not.toBeNull();
    });
  });
});

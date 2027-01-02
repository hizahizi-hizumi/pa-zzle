import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import { createMatchstickBoard } from "@/games/matchstick/puzzle/equation";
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

describe("TouchableExample", () => {
  beforeEach(() => {
    render(
      <HowToPlayExamplePanel resettable>
        <TouchableExample
          example={{
            puzzle: {
              startBoard: createMatchstickBoard("9-1=5"),
              moveLimit: 1,
            },
            answerBoard: createMatchstickBoard("6-1=5"),
          }}
          judged
        />
      </HowToPlayExamplePanel>,
    );
  });

  test("正しい式にしても、置く音だけを鳴らし、クリアの音を鳴らさないこと", () => {
    press("1文字目 右上の棒", "1文字目 左下の置き場所");

    const sounds = listPlayedSounds();

    expect(sounds).toEqual(["placed"]);
  });

  test("本数を使い切った後に別の棒を押すと、持たずに、持ち上がらない音を鳴らすこと", () => {
    press("1文字目 右上の棒", "1文字目 左下の置き場所", "1文字目 上の棒");

    const sounds = listPlayedSounds();
    const places = screen.queryAllByRole("button", { name: /置き場所$/ });

    expect(sounds).toEqual(["placed", "refused"]);
    expect(places).toEqual([]);
  });
});

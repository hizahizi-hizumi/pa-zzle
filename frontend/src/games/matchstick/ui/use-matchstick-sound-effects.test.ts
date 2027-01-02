import { renderHook } from "@testing-library/react";

import { useMatchstickSoundEffects } from "@/games/matchstick/ui/use-matchstick-sound-effects";
import { playSound } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({
  REPEATED_SOUND_VARIATION: {},
  defineSoundEffect: (url: string) => ({ url }),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
}));

type SoundProps = Parameters<typeof useMatchstickSoundEffects>;

const stick = { cellIndex: 1, slot: 2 };
const placed = { id: 1, stick, destination: { cellIndex: 4, slot: 1 } };
const refused = { id: 2, stick };

function listPlayedSounds(): (string | undefined)[] {
  return vi
    .mocked(playSound)
    .mock.calls.map(([sound]) => sound.url.match(/([\w-]+)\.flac/)?.[1]);
}

afterEach(() => {
  vi.mocked(playSound).mockClear();
  vi.unstubAllGlobals();
});

describe("useMatchstickSoundEffects", () => {
  let rerender: (props: SoundProps) => void;

  function renderSoundEffects(reduced: boolean) {
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({ matches: reduced }) as MediaQueryList),
    );
    ({ rerender } = renderHook<void, SoundProps>(
      (props) => useMatchstickSoundEffects(...props),
      { initialProps: [null, null, "playing"] },
    ));
  }

  const operationCases = [
    ["棒を置くと、置く音", [placed, null, "playing"], "placed"],
    [
      "本数を超えて棒を持とうとすると、持ち上がらない音",
      [null, refused, "playing"],
      "refused",
    ],
  ] as const;

  test.each(operationCases)("%sを鳴らすこと", (_, props, expected) => {
    renderSoundEffects(false);
    rerender([...props]);

    const sounds = listPlayedSounds();

    expect(sounds).toEqual([expected]);
  });

  test("正しい式にすると、置く音の後に、火がともる音を左から4回鳴らし、和音で終えること", () => {
    renderSoundEffects(false);
    rerender([placed, null, "clearing"]);

    const sounds = listPlayedSounds();
    const delays = vi
      .mocked(playSound)
      .mock.calls.map(([, options]) => options?.delayMs ?? 0);

    expect(sounds).toEqual([
      "placed",
      ...Array.from({ length: 4 }, () => "ignited"),
      "clear-chord",
    ]);
    expect(delays).toEqual(delays.toSorted((left, right) => left - right));
  });

  test("動きを減らす設定で正しい式にすると、置く音と和音だけを鳴らすこと", () => {
    renderSoundEffects(true);
    rerender([placed, null, "clearing"]);

    const sounds = listPlayedSounds();

    expect(sounds).toEqual(["placed", "clear-chord"]);
  });
});

import { renderHook } from "@testing-library/react";

import type { LightsOffOperation } from "@/games/lights-off/play/use-lights-off-play";
import { useLightsOffSoundEffects } from "@/games/lights-off/ui/use-lights-off-sound-effects";
import type { GameProgress } from "@/games/play";
import { playSound } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({
  cancelPendingSounds: vi.fn(),
  REPEATED_SOUND_VARIATION: {},
  defineSoundEffect: (url: string) => ({ url }),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
}));

afterEach(() => {
  vi.mocked(playSound).mockClear();
  vi.unstubAllGlobals();
});

type SoundProps = {
  operation: LightsOffOperation | null;
  progress: GameProgress;
};

const pressed: LightsOffOperation = { id: 1, cellIndex: 4 };

function listPlayedSounds(): (string | undefined)[] {
  return vi
    .mocked(playSound)
    .mock.calls.map(([sound]) => sound.url.match(/([\w-]+)\.flac/)?.[1]);
}

describe("useLightsOffSoundEffects", () => {
  let rerender: (props: SoundProps) => void;

  function renderSoundEffects(reduced: boolean) {
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({ matches: reduced }) as MediaQueryList),
    );
    ({ rerender } = renderHook<void, SoundProps>(
      ({ operation, progress }) =>
        useLightsOffSoundEffects(operation, progress),
      { initialProps: { operation: null, progress: "playing" } },
    ));
  }

  test("マスを押すと、押す音を鳴らすこと", () => {
    renderSoundEffects(false);
    rerender({ operation: pressed, progress: "playing" });

    const sounds = listPlayedSounds();

    expect(sounds).toEqual(["press"]);
  });

  test.each([
    ["動かす", false],
    ["動きを減らす", true],
  ] as const)(
    "%s設定で最後の明かりを消すと、押す音の後にクリアの音を鳴らすこと",
    (_, reduced) => {
      renderSoundEffects(reduced);
      rerender({ operation: pressed, progress: "clearing" });

      const sounds = listPlayedSounds();

      expect(sounds).toEqual(["press", "clear-chord"]);
    },
  );
});

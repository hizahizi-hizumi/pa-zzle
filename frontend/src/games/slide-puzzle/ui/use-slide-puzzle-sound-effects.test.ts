import { renderHook } from "@testing-library/react";

import type { GameProgress } from "@/games/play";
import { useSlidePuzzleSoundEffects } from "@/games/slide-puzzle/ui/use-slide-puzzle-sound-effects";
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

type SoundProps = { progress: GameProgress };

function listPlayedSounds(): (string | undefined)[] {
  return vi
    .mocked(playSound)
    .mock.calls.map(([sound]) => sound.url.match(/([\w-]+)\.flac/)?.[1]);
}

describe("useSlidePuzzleSoundEffects", () => {
  let rerender: (props: SoundProps) => void;

  function renderSoundEffects(reduced: boolean) {
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({ matches: reduced }) as MediaQueryList),
    );
    ({ rerender } = renderHook<void, SoundProps>(
      ({ progress }) => useSlidePuzzleSoundEffects(null, progress),
      { initialProps: { progress: "playing" } },
    ));
  }

  describe("動かす設定の場合", () => {
    beforeEach(() => {
      renderSoundEffects(false);
    });

    test("完成したら、円が閉じる音を1回だけ鳴らすこと", () => {
      rerender({ progress: "clearing" });

      const sounds = listPlayedSounds();

      expect(sounds).toEqual(["ring-closed"]);
    });
  });

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      renderSoundEffects(true);
    });

    test("完成したら、円が閉じる音だけを鳴らすこと", () => {
      rerender({ progress: "clearing" });

      const sounds = listPlayedSounds();

      expect(sounds).toEqual(["ring-closed"]);
    });
  });
});

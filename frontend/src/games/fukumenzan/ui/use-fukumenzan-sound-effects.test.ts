import { renderHook } from "@testing-library/react";

import type { FukumenzanOperation } from "@/games/fukumenzan/play/fukumenzan-play-state";
import { useFukumenzanSoundEffects } from "@/games/fukumenzan/ui/use-fukumenzan-sound-effects";
import type { GameProgress } from "@/games/play";
import { CLEAR_LEAD_MS } from "@/games/play-motion";
import { playSound, type SoundEffect } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({
  cancelPendingSounds: vi.fn(),
  defineSoundEffect: (url: string) => ({ url }),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
  REPEATED_SOUND_VARIATION: { pitchCents: 30, volumeRatio: 0.12 },
}));

afterEach(() => {
  vi.mocked(playSound).mockClear();
  vi.unstubAllGlobals();
});

type SoundProps = {
  operation: FukumenzanOperation | null;
  progress: GameProgress;
};

function readSoundName(sound: SoundEffect): string | undefined {
  return sound.url.match(/([\w-]+)\.flac/)?.[1];
}

function listPlayedSounds(): (string | undefined)[] {
  return vi
    .mocked(playSound)
    .mock.calls.map(([sound]) => readSoundName(sound as SoundEffect));
}

describe("useFukumenzanSoundEffects", () => {
  let rerender: (props: SoundProps) => void;

  function renderSoundEffects(reduced: boolean) {
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({ matches: reduced }) as MediaQueryList),
    );
    ({ rerender } = renderHook<void, SoundProps>(
      ({ operation, progress }) =>
        useFukumenzanSoundEffects(operation, progress),
      { initialProps: { operation: null, progress: "playing" } },
    ));
  }

  describe("動かす設定の場合", () => {
    beforeEach(() => {
      renderSoundEffects(false);
    });

    const operationTypes = ["placed", "written", "erased", "returned"] as const;

    test.each(operationTypes)(
      "%s の知らせを受けると、その種類の音を鳴らすこと",
      (type) => {
        rerender({ operation: { id: 1, type }, progress: "playing" });

        const sounds = listPlayedSounds();

        expect(sounds).toEqual([type]);
      },
    );

    describe("知らせを受けて音を鳴らした場合", () => {
      beforeEach(() => {
        rerender({ operation: { id: 1, type: "placed" }, progress: "playing" });
      });

      test("同じ知らせで描き直しても、もう一度は鳴らさないこと", () => {
        rerender({ operation: { id: 1, type: "placed" }, progress: "playing" });

        const sounds = listPlayedSounds();

        expect(sounds).toEqual(["placed"]);
      });
    });

    test("完成したら、盤が変わり始めるのに合わせて、和音を1回鳴らすこと", () => {
      rerender({ operation: null, progress: "clearing" });

      const sounds = vi
        .mocked(playSound)
        .mock.calls.map(([sound, options]) => [
          readSoundName(sound),
          options?.delayMs,
        ]);

      expect(sounds).toEqual([["cleared-chord", CLEAR_LEAD_MS]]);
    });
  });

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      renderSoundEffects(true);
    });

    test("完成したら、和音だけを鳴らすこと", () => {
      rerender({ operation: null, progress: "clearing" });

      const sounds = listPlayedSounds();

      expect(sounds).toEqual(["cleared-chord"]);
    });
  });
});

import { renderHook } from "@testing-library/react";

import type { FukumenzanOperation } from "@/games/fukumenzan/play/fukumenzan-play-state";
import { useFukumenzanSoundEffects } from "@/games/fukumenzan/ui/use-fukumenzan-sound-effects";
import type { GameProgress } from "@/games/play";
import {
  playLayeredSound,
  playSound,
  type SoundEffect,
} from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({
  defineSoundEffect: (url: string) => ({ url }),
  playSound: vi.fn(),
  playLayeredSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
  REPEATED_SOUND_VARIATION: { pitchCents: 30, volumeRatio: 0.12 },
}));

afterEach(() => {
  vi.mocked(playSound).mockClear();
  vi.mocked(playLayeredSound).mockClear();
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
        useFukumenzanSoundEffects(operation, progress, 4),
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

    test("完成したら、答えの桁が一の位から跳ねるのに合わせて段の音を鳴らし、最後の桁で和音を鳴らすこと", () => {
      rerender({ operation: null, progress: "clearing" });

      const [layers, options] = vi.mocked(playLayeredSound).mock.calls[0]!;

      expect({
        layers: layers.map(({ sound, offsetMs }) => [
          readSoundName(sound),
          offsetMs,
        ]),
        delayMs: options?.delayMs,
      }).toEqual({
        layers: [
          ["cleared-step-1", 0],
          ["cleared-step-2", 110],
          ["cleared-step-3", 220],
          ["cleared-chord", 330],
        ],
        delayMs: 180,
      });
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
      expect(playLayeredSound).not.toHaveBeenCalled();
    });
  });
});

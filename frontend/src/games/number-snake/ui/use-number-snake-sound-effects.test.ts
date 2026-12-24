import { renderHook } from "@testing-library/react";
import type { NumberSnakeOperation } from "@/games/number-snake/play/use-number-snake-play";
import {
  NUMBER_SNAKE_CLEAR_FINISH_OFFSET_MS,
  NUMBER_SNAKE_CLEAR_NUMBER_PEAK_MS,
  NUMBER_SNAKE_CLEAR_TRAVEL_MS,
} from "@/games/number-snake/ui/board/board-motion-timing";
import {
  _private,
  useNumberSnakeSoundEffects,
} from "@/games/number-snake/ui/use-number-snake-sound-effects";
import type { GameProgress } from "@/games/play";
import {
  playLayeredSound,
  playSound,
  type SoundEffect,
} from "@/lib/audio/sound-effects";

const { CLEAR_LINK_RISE_SEMITONES, CLEAR_LINK_SOUND_LIMIT } = _private;

vi.mock("@/lib/audio/sound-effects", () => ({
  defineSoundEffect: (url: string) => ({ url }),
  playLayeredSound: vi.fn(),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
  REPEATED_SOUND_VARIATION: { pitchCents: 30, volumeRatio: 0.12 },
}));

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

function getSoundName({ url }: SoundEffect): string | undefined {
  return url.match(/([\w-]+)\.flac/)?.[1];
}

function listPlayedSounds() {
  return vi.mocked(playSound).mock.calls.map(([sound, options]) => ({
    name: getSoundName(sound),
    delayMs: options?.delayMs,
    playbackRate: options?.playbackRate,
  }));
}

type SoundProps = {
  operation: NumberSnakeOperation | null;
  progress: GameProgress;
};

describe("useNumberSnakeSoundEffects", () => {
  let rerender: (props: SoundProps) => void;

  function renderSoundEffects(reduced: boolean) {
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({ matches: reduced })),
    );
    ({ rerender } = renderHook(
      ({ operation, progress }: SoundProps) =>
        useNumberSnakeSoundEffects(operation, progress, 25),
      { initialProps: { operation: null, progress: "playing" } as SoundProps },
    ));
  }

  describe("動きを減らさない設定の場合", () => {
    beforeEach(() => {
      renderSoundEffects(false);
    });

    const placedCases = [
      [0, ["placed"]],
      [1, ["placed", "linked"]],
      [2, ["placed", "linked", "linked"]],
    ] as const;

    test.each(placedCases)(
      "置いて胴が%s か所つながると、置く音にその数だけつながる音を重ねること",
      (connectionCount, expected) => {
        rerender({
          operation: { id: 0, type: "placed", connectionCount },
          progress: "playing",
        });
        const layers = vi.mocked(playLayeredSound).mock.calls[0]?.[0] ?? [];

        expect(layers.map(({ sound }) => getSoundName(sound))).toEqual(
          expected,
        );
      },
    );

    test("外すと、外す音だけを鳴らすこと", () => {
      rerender({ operation: { id: 0, type: "removed" }, progress: "playing" });

      expect(listPlayedSounds().map(({ name }) => name)).toEqual(["removed"]);
      expect(playLayeredSound).not.toHaveBeenCalled();
    });

    test("クリアで、道をたどる色に合わせてつながる音を高くしながら続け、和音で終えること", () => {
      rerender({ operation: null, progress: "clearing" });
      const sounds = listPlayedSounds();

      expect(sounds).toHaveLength(CLEAR_LINK_SOUND_LIMIT + 1);
      expect(sounds[0]).toEqual({
        name: "linked",
        delayMs: NUMBER_SNAKE_CLEAR_NUMBER_PEAK_MS,
        playbackRate: 1,
      });
      expect(sounds.at(-2)).toEqual({
        name: "linked",
        delayMs:
          NUMBER_SNAKE_CLEAR_TRAVEL_MS + NUMBER_SNAKE_CLEAR_NUMBER_PEAK_MS,
        playbackRate: 2 ** (CLEAR_LINK_RISE_SEMITONES / 12),
      });
      expect(sounds.at(-1)).toEqual({
        name: "cleared-chord",
        delayMs: NUMBER_SNAKE_CLEAR_FINISH_OFFSET_MS,
        playbackRate: undefined,
      });
    });
  });

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      renderSoundEffects(true);
    });

    test("クリアで、つながった盤に和音だけを鳴らすこと", () => {
      rerender({ operation: null, progress: "clearing" });

      expect(listPlayedSounds().map(({ name }) => name)).toEqual([
        "cleared-chord",
      ]);
    });
  });
});

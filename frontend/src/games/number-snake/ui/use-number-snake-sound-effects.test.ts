import { renderHook } from "@testing-library/react";
import type { NumberSnakeOperation } from "@/games/number-snake/play/use-number-snake-play";
import { useNumberSnakeSoundEffects } from "@/games/number-snake/ui/use-number-snake-sound-effects";
import type { GameProgress } from "@/games/play";
import { CLEAR_LEAD_MS } from "@/games/play-motion";
import {
  playLayeredSound,
  playSound,
  type SoundEffect,
} from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({
  cancelPendingSounds: vi.fn(),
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
        useNumberSnakeSoundEffects(operation, progress),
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
      "置いて%s か所つながると、置く音にその数だけつながる音を重ねること",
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

    test("クリアで、盤が変わり始める時刻に和音を1回だけ鳴らすこと", () => {
      rerender({ operation: null, progress: "clearing" });

      expect(listPlayedSounds()).toEqual([
        { name: "cleared-chord", delayMs: CLEAR_LEAD_MS },
      ]);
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

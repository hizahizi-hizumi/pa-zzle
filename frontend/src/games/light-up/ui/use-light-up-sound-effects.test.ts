import { renderHook } from "@testing-library/react";

import type { LightUpOperation } from "@/games/light-up/play/use-light-up-play";
import { useLightUpSoundEffects } from "@/games/light-up/ui/use-light-up-sound-effects";
import type { GameProgress } from "@/games/play";
import {
  RULE_CLEAR_END_MS,
  RULE_CLEAR_LEAD_MS,
  RULE_CLEAR_MS,
} from "@/games/rule-motion";
import { playSound, type SoundEffect } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({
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
  operation: LightUpOperation | null;
  progress: GameProgress;
};

function listPlayedSounds() {
  return vi.mocked(playSound).mock.calls.map(([sound, options]) => ({
    name: (sound as SoundEffect).url.match(/([\w-]+)\.flac/)?.[1],
    delayMs: options?.delayMs,
    playbackRate: options?.playbackRate,
    varied: options?.variation !== undefined,
  }));
}

describe("useLightUpSoundEffects", () => {
  let rerender: (props: SoundProps) => void;

  function renderSoundEffects(reduced: boolean) {
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({ matches: reduced })),
    );
    ({ rerender } = renderHook(
      ({ operation, progress }: SoundProps) =>
        useLightUpSoundEffects(operation, progress),
      { initialProps: { operation: null, progress: "playing" } as SoundProps },
    ));
  }

  describe("動きを減らさない設定の場合", () => {
    beforeEach(() => {
      renderSoundEffects(false);
    });

    const operationCases = [
      ["bulb-lit", "bulb-lit"],
      ["mark-placed", "mark-placed"],
      ["emptied", "emptied"],
    ] as const;

    test.each(operationCases)(
      "%s の知らせで、行き先の状態の音 %s を高さを散らして鳴らすこと",
      (type, expected) => {
        rerender({
          operation: { id: 1, type, cellIndex: 0 },
          progress: "playing",
        });

        expect(listPlayedSounds()).toEqual([
          {
            name: expected,
            delayMs: undefined,
            playbackRate: undefined,
            varied: true,
          },
        ]);
      },
    );

    test("同じ知らせを描き直しても、もう一度は鳴らさないこと", () => {
      const operation: LightUpOperation = {
        id: 1,
        type: "bulb-lit",
        cellIndex: 0,
      };
      rerender({ operation, progress: "playing" });
      rerender({ operation, progress: "playing" });

      expect(listPlayedSounds()).toHaveLength(1);
    });

    test("クリアで、段ごとに高くなるランプの音と、仕上げの和音を演出に合わせて鳴らすこと", () => {
      rerender({ operation: null, progress: "clearing" });

      expect(listPlayedSounds()).toEqual([
        ...[0, 2, 4, 7, 9].map((semitones, step) => ({
          name: "clear-step",
          delayMs: RULE_CLEAR_LEAD_MS + (step * RULE_CLEAR_MS) / 5,
          playbackRate: 2 ** (semitones / 12),
          varied: false,
        })),
        {
          name: "clear-chord",
          delayMs: RULE_CLEAR_END_MS,
          playbackRate: undefined,
          varied: false,
        },
      ]);
    });
  });

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      renderSoundEffects(true);
    });

    test("クリアで、映し終えた盤面に和音だけを鳴らすこと", () => {
      rerender({ operation: null, progress: "clearing" });

      expect(listPlayedSounds()).toEqual([
        {
          name: "clear-chord",
          delayMs: 0,
          playbackRate: undefined,
          varied: false,
        },
      ]);
    });
  });
});

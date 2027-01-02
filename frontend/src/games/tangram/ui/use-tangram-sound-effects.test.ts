import { renderHook } from "@testing-library/react";

import type { GameProgress } from "@/games/play";
import type { TangramOperation } from "@/games/tangram/play/operation";
import {
  CLEAR_CHORD_OFFSET_MS,
  getClearLightPeakMs,
} from "@/games/tangram/ui/board/clear/clear-timing";
import { useTangramSoundEffects } from "@/games/tangram/ui/use-tangram-sound-effects";
import { playSound, type SoundEffect } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({
  defineSoundEffect: (url: string) => ({ url }),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
  REPEATED_SOUND_VARIATION: { pitchCents: 30, volumeRatio: 0.12 },
}));

type SoundProps = {
  operation: TangramOperation | null;
  progress: GameProgress;
};

function listPlayedSounds() {
  return vi.mocked(playSound).mock.calls.map(([sound, options]) => ({
    name: (sound as SoundEffect).url.match(/([\w-]+)\.flac/)?.[1],
    delayMs: options?.delayMs ?? 0,
    playbackRate: options?.playbackRate ?? 1,
    varied: options?.variation !== undefined,
  }));
}

afterEach(() => {
  vi.mocked(playSound).mockClear();
  vi.unstubAllGlobals();
});

describe("useTangramSoundEffects", () => {
  let rerender: (props: SoundProps) => void;

  function renderSoundEffects(reduced: boolean) {
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({ matches: reduced })),
    );
    ({ rerender } = renderHook(
      ({ operation, progress }: SoundProps) =>
        useTangramSoundEffects(operation, progress),
      { initialProps: { operation: null, progress: "playing" } as SoundProps },
    ));
  }

  describe("動きを減らさない設定の場合", () => {
    beforeEach(() => {
      renderSoundEffects(false);
    });

    const operationCases: readonly [
      string,
      string,
      number,
      TangramOperation,
    ][] = [
      ["回す", "piece-turned", 1, { id: 1, type: "turned", pieceIndex: 0 }],
      ["裏返す", "piece-flipped", 1, { id: 1, type: "flipped", pieceIndex: 3 }],
      [
        "大きいピースを置く",
        "piece-placed",
        0.9,
        { id: 1, type: "placed", pieceIndex: 1 },
      ],
      [
        "小さいピースを置く",
        "piece-placed",
        1.1,
        { id: 1, type: "placed", pieceIndex: 6 },
      ],
      [
        "手元へ戻す",
        "piece-returned",
        1,
        { id: 1, type: "returned", pieceIndex: 0 },
      ],
      [
        "置けない所で離す",
        "placement-rejected",
        1,
        {
          id: 1,
          type: "rejected",
          pieceIndex: 0,
          obstacle: "piece",
          center: { x: 2, y: 2 },
        },
      ],
    ];

    test.each(operationCases)(
      "%sと、%s の音を速さ %d 倍で、高さを散らして鳴らすこと",
      (_, name, playbackRate, operation) => {
        rerender({ operation, progress: "playing" });

        expect(listPlayedSounds()).toEqual([
          { name, delayMs: 0, playbackRate, varied: true },
        ]);
      },
    );

    test("クリアで、7枚の光に合わせて高さを上げながらはじき、響きで終えること", () => {
      rerender({ operation: null, progress: "clearing" });
      const sounds = listPlayedSounds();
      const steps = sounds.slice(0, -1);
      const rates = steps.map(({ playbackRate }) => playbackRate);

      expect(steps.map(({ name, delayMs }) => [name, delayMs])).toEqual(
        Array.from({ length: 7 }, (_, order) => [
          "cleared-step",
          getClearLightPeakMs(order),
        ]),
      );
      expect(rates).toEqual(rates.toSorted((left, right) => left - right));
      expect(sounds.at(-1)).toMatchObject({
        name: "cleared-chord",
        delayMs: CLEAR_CHORD_OFFSET_MS,
      });
    });
  });

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      renderSoundEffects(true);
    });

    test("クリアで、間を置かずに響きだけを鳴らすこと", () => {
      rerender({ operation: null, progress: "clearing" });

      expect(
        listPlayedSounds().map(({ name, delayMs }) => [name, delayMs]),
      ).toEqual([["cleared-chord", 0]]);
    });
  });
});

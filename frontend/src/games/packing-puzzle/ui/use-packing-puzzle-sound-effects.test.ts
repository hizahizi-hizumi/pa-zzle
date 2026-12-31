import { renderHook } from "@testing-library/react";

import type { PackingPuzzleOperation } from "@/games/packing-puzzle/play/operation";
import { usePackingPuzzleSoundEffects } from "@/games/packing-puzzle/ui/use-packing-puzzle-sound-effects";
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
  operation: PackingPuzzleOperation | null;
  progress: GameProgress;
};

function listPlayedSounds() {
  return vi.mocked(playSound).mock.calls.map(([sound, options]) => ({
    name: (sound as SoundEffect).url.match(/([\w-]+)\.flac/)?.[1],
    delayMs: options?.delayMs ?? 0,
    varied: options?.variation !== undefined,
  }));
}

describe("usePackingPuzzleSoundEffects", () => {
  let rerender: (props: SoundProps) => void;

  function renderSoundEffects(reduced: boolean) {
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({ matches: reduced })),
    );
    ({ rerender } = renderHook(
      ({ operation, progress }: SoundProps) =>
        usePackingPuzzleSoundEffects(operation, progress),
      { initialProps: { operation: null, progress: "playing" } as SoundProps },
    ));
  }

  const operationCases: readonly [string, string, PackingPuzzleOperation][] = [
    [
      "手元で回す",
      "piece-turned",
      { id: 1, type: "turned", pieceIndex: 0, reshaped: true },
    ],
    ["枠にはまる", "piece-placed", { id: 1, type: "placed", pieceIndex: 0 }],
    [
      "枠から手元へ外す",
      "piece-removed",
      { id: 1, type: "returned", pieceIndex: 0 },
    ],
    [
      "置けない所で離す",
      "placement-rejected",
      {
        id: 1,
        type: "rejected",
        pieceIndex: 0,
        position: { row: 0, column: 0 },
      },
    ],
  ];

  const unchangedTurn: PackingPuzzleOperation = {
    id: 1,
    type: "turned",
    pieceIndex: 0,
    reshaped: false,
  };

  describe("動きを減らさない設定の場合", () => {
    beforeEach(() => {
      renderSoundEffects(false);
    });

    test.each(operationCases)(
      "%sと、%s の音を高さを散らして鳴らすこと",
      (_, expected, operation) => {
        rerender({ operation, progress: "playing" });

        expect(listPlayedSounds()).toEqual([
          { name: expected, delayMs: 0, varied: true },
        ]);
      },
    );

    test("形の変わらないピースも、押すと音を鳴らすこと", () => {
      rerender({ operation: unchangedTurn, progress: "playing" });

      expect(listPlayedSounds()).toHaveLength(1);
    });

    test("クリアで、盤が変わり始める時刻に余韻を1回だけ鳴らすこと", () => {
      rerender({ operation: null, progress: "clearing" });

      expect(listPlayedSounds()).toEqual([
        {
          name: "cleared-chime",
          delayMs: CLEAR_LEAD_MS,
          varied: false,
        },
      ]);
    });
  });

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      renderSoundEffects(true);
    });

    test("形の変わらないピースを回しても、音を鳴らさないこと", () => {
      rerender({ operation: unchangedTurn, progress: "playing" });

      expect(listPlayedSounds()).toEqual([]);
    });

    test("クリアで、間を置かずに余韻を鳴らすこと", () => {
      rerender({ operation: null, progress: "clearing" });

      expect(listPlayedSounds()).toEqual([
        { name: "cleared-chime", delayMs: 0, varied: false },
      ]);
    });
  });
});

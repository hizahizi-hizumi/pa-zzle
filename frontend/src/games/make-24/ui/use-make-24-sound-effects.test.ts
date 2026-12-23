import { renderHook } from "@testing-library/react";

import type { Make24Operation } from "@/games/make-24/play/press";
import { createMake24Card } from "@/games/make-24/puzzle/cards";
import {
  CLEAR_FILL_START_MS,
  CLEAR_GOLD_START_MS,
} from "@/games/make-24/ui/board/clear/clear-timing";
import { MERGE_CONTACT_MS } from "@/games/make-24/ui/board/motion/merge-motion";
import { REPEL_CONTACT_MS } from "@/games/make-24/ui/board/motion/refusal-motion";
import { useMake24SoundEffects } from "@/games/make-24/ui/use-make-24-sound-effects";
import type { GameProgress } from "@/games/play";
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
  operation: Make24Operation | null;
  progress: GameProgress;
};

const combined: Make24Operation = {
  id: 1,
  type: "combined",
  firstIndex: 0,
  secondIndex: 1,
  firstCard: createMake24Card(3),
  secondCard: createMake24Card(8),
};
const divisionByZero: Make24Operation = {
  id: 1,
  type: "division-by-zero",
  firstIndex: 0,
  secondIndex: 1,
};

function listPlayedSounds() {
  return vi
    .mocked(playSound)
    .mock.calls.map(([sound, options]) => [
      (sound as SoundEffect).url.match(/([\w-]+)\.flac/)?.[1],
      options?.delayMs ?? 0,
    ]);
}

describe("useMake24SoundEffects", () => {
  let rerender: (props: SoundProps) => void;

  function renderSoundEffects(reduced: boolean) {
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({ matches: reduced })),
    );
    ({ rerender } = renderHook(
      ({ operation, progress }: SoundProps) =>
        useMake24SoundEffects(operation, progress),
      { initialProps: { operation: null, progress: "playing" } as SoundProps },
    ));
  }

  describe("動きを減らさない設定の場合", () => {
    beforeEach(() => {
      renderSoundEffects(false);
    });

    const operationCases = [
      ["combined", combined, [["combined", MERGE_CONTACT_MS]]],
      ["division-by-zero", divisionByZero, [["repelled", REPEL_CONTACT_MS]]],
      ["card-missing", { id: 1, type: "card-missing" }, []],
      ["last-card", { id: 1, type: "last-card" }, []],
    ] as const;

    test.each(operationCases)(
      "%s の知らせで、地金が触れる時刻に鳴らす音を決めること",
      (_, operation, expected) => {
        rerender({ operation, progress: "playing" });

        expect(listPlayedSounds()).toEqual(expected);
      },
    );

    test("クリアで、鋳型が満ちる間に3つの音を、金に固まる時刻に仕上げの音を鳴らすこと", () => {
      rerender({ operation: null, progress: "clearing" });

      const sounds = listPlayedSounds();

      expect(sounds.map(([name]) => name)).toEqual([
        "cleared-pour",
        "cleared-pour",
        "cleared-pour",
        "cleared-gold",
      ]);
      expect(sounds[0]?.[1]).toBe(CLEAR_FILL_START_MS);
      expect(sounds[3]?.[1]).toBe(CLEAR_GOLD_START_MS);
    });
  });

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      renderSoundEffects(true);
    });

    test("合わせた音を待たずに鳴らすこと", () => {
      rerender({ operation: combined, progress: "playing" });

      expect(listPlayedSounds()).toEqual([["combined", 0]]);
    });

    test("クリアで、仕上がった延べ棒に仕上げの音だけを鳴らすこと", () => {
      rerender({ operation: null, progress: "clearing" });

      expect(listPlayedSounds()).toEqual([["cleared-gold", 0]]);
    });
  });
});

import { renderHook } from "@testing-library/react";

import type { Make24FormulaOperation } from "@/games/make-24/play/formula-operation";
import { useFormulaSoundEffects } from "@/games/make-24/ui/board/use-formula-sound-effects";
import type { GameProgress } from "@/games/play";
import { playSound, type SoundEffect } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({
  defineSoundEffect: (url: string) => ({ url }),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
}));

type SoundProps = {
  operation: Make24FormulaOperation | null;
  progress: GameProgress;
};

const insertedNumber: Make24FormulaOperation = {
  id: 1,
  type: "inserted",
  token: { kind: "number", cardIndex: 0, value: 1 },
};

function listPlayedSounds() {
  return vi.mocked(playSound).mock.calls.map(([sound, options]) => ({
    name: (sound as SoundEffect).url.match(/([\w-]+)\.flac/)?.[1],
    delayMs: options?.delayMs ?? 0,
  }));
}

describe("useFormulaSoundEffects", () => {
  let rerender: (props: SoundProps) => void;

  function renderSoundEffects(reduced: boolean): void {
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({ matches: reduced })),
    );
    ({ rerender } = renderHook(
      ({ operation, progress }: SoundProps) =>
        useFormulaSoundEffects(operation, progress),
      { initialProps: { operation: null, progress: "playing" } as SoundProps },
    ));
  }

  afterEach(() => {
    vi.mocked(playSound).mockClear();
    vi.unstubAllGlobals();
  });

  describe("動きを減らさない設定の場合", () => {
    beforeEach(() => {
      renderSoundEffects(false);
    });

    test("クリアすると、高さを上げながら3回鳴らし、仕上げの音へつなぐこと", () => {
      rerender({ operation: insertedNumber, progress: "clearing" });

      const sounds = listPlayedSounds();

      expect(sounds).toEqual([
        { name: "cleared-pour", delayMs: 0 },
        { name: "cleared-pour", delayMs: 110 },
        { name: "cleared-pour", delayMs: 220 },
        { name: "cleared-gold", delayMs: 330 },
      ]);
    });

    test("断ると、断る音を鳴らすこと", () => {
      rerender({ operation: { id: 1, type: "refused" }, progress: "playing" });

      const sounds = listPlayedSounds();

      expect(sounds).toEqual([{ name: "repelled", delayMs: 0 }]);
    });

    test("字を入れても、鳴らさないこと", () => {
      rerender({ operation: insertedNumber, progress: "playing" });

      const sounds = listPlayedSounds();

      expect(sounds).toEqual([]);
    });
  });

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      renderSoundEffects(true);
    });

    test("クリアすると、仕上げの音だけを鳴らすこと", () => {
      rerender({ operation: insertedNumber, progress: "clearing" });

      const sounds = listPlayedSounds();

      expect(sounds).toEqual([{ name: "cleared-gold", delayMs: 0 }]);
    });
  });
});

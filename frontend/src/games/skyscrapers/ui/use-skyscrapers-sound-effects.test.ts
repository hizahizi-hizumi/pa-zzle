import { renderHook } from "@testing-library/react";
import type { GameProgress } from "@/games/play";
import { CLEAR_LEAD_MS } from "@/games/play-motion";
import type { SkyscrapersOperation } from "@/games/skyscrapers/play/use-skyscrapers-play";
import { useSkyscrapersSoundEffects } from "@/games/skyscrapers/ui/use-skyscrapers-sound-effects";
import { playSound } from "@/lib/audio/sound-effects";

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
  operation: SkyscrapersOperation | null;
  progress: GameProgress;
};

function listPlayedSounds() {
  return vi.mocked(playSound).mock.calls.map(([sound, options]) => ({
    name: sound.url.match(/([\w-]+)\.flac/)?.[1],
    delayMs: options?.delayMs ?? 0,
    playbackRate: options?.playbackRate ?? 1,
  }));
}

function createOperation(
  id: number,
  type: "built" | "demolished",
  buildingHeight: number,
): SkyscrapersOperation {
  return { id, type, buildingHeight };
}

describe("useSkyscrapersSoundEffects", () => {
  const size = 7;
  let rerender: (props: SoundProps) => void;

  function renderSoundEffects(reduced: boolean) {
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({ matches: reduced })),
    );
    ({ rerender } = renderHook(
      ({ operation, progress }: SoundProps) =>
        useSkyscrapersSoundEffects(operation, progress, size),
      { initialProps: { operation: null, progress: "playing" } as SoundProps },
    ));
  }

  describe("動きを減らさない設定の場合", () => {
    beforeEach(() => {
      renderSoundEffects(false);
    });

    const operationCases = [
      ["built", createOperation(1, "built", 4)],
      ["demolished", createOperation(1, "demolished", 4)],
      ["memo-written", { id: 1, type: "memo-written" }],
      ["memo-erased", { id: 1, type: "memo-erased" }],
    ] as const satisfies readonly (readonly [
      SkyscrapersOperation["type"],
      SkyscrapersOperation,
    ])[];

    test.each(operationCases)(
      "%s の知らせで同じ名前の音をすぐに鳴らすこと",
      (name, operation) => {
        rerender({ operation, progress: "playing" });
        const played = listPlayedSounds();

        expect(played).toMatchObject([{ name, delayMs: 0 }]);
      },
    );

    test("高いビルほど低く鳴らすこと", () => {
      for (const height of [1, 2, 3, 4, 5, 6, 7]) {
        rerender({
          operation: createOperation(height, "built", height),
          progress: "playing",
        });
      }
      const rates = listPlayedSounds().map(({ playbackRate }) => playbackRate);

      expect(new Set(rates).size).toBe(size);
      expect(rates).toEqual(rates.toSorted((left, right) => right - left));
    });

    test("消すキーの知らせでは鳴らさないこと", () => {
      rerender({
        operation: { ...createOperation(1, "demolished", 4), silent: true },
        progress: "playing",
      });
      const played = listPlayedSounds();

      expect(played).toEqual([]);
    });

    test("クリアすると、盤が変わり始めるのに合わせて、和音を1回鳴らすこと", () => {
      rerender({ operation: null, progress: "clearing" });
      const played = listPlayedSounds();

      expect(played).toMatchObject([
        { name: "cleared-finish", delayMs: CLEAR_LEAD_MS },
      ]);
    });
  });

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      renderSoundEffects(true);
    });

    test("クリアすると、和音だけをすぐに鳴らすこと", () => {
      rerender({ operation: null, progress: "clearing" });
      const played = listPlayedSounds();

      expect(played).toMatchObject([{ name: "cleared-finish", delayMs: 0 }]);
    });
  });
});

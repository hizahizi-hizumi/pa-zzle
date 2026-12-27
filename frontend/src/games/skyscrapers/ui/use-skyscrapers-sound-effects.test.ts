import { renderHook } from "@testing-library/react";
import type { GameProgress } from "@/games/play";
import type { SkyscrapersOperation } from "@/games/skyscrapers/play/use-skyscrapers-play";
import { BUILDING_LANDING_MS } from "@/games/skyscrapers/ui/board/building-animation";
import {
  getClearFinishOffsetMs,
  getClearStepOffsetMs,
} from "@/games/skyscrapers/ui/board/clear/SkyscrapersClearAnimation";
import { useSkyscrapersSoundEffects } from "@/games/skyscrapers/ui/use-skyscrapers-sound-effects";
import { playSound } from "@/lib/audio/sound-effects";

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
  return { id, type, cellIndex: 0, buildingHeight };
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
      ["built", BUILDING_LANDING_MS, createOperation(1, "built", 4)],
      ["demolished", 0, createOperation(1, "demolished", 4)],
      ["memo-written", 0, { id: 1, type: "memo-written", cellIndex: 0 }],
      ["memo-erased", 0, { id: 1, type: "memo-erased", cellIndex: 0 }],
    ] as const satisfies readonly (readonly [
      SkyscrapersOperation["type"],
      number,
      SkyscrapersOperation,
    ])[];

    test.each(operationCases)(
      "%s の知らせで同じ名前の音を鳴らし、%s ms だけ遅らせること",
      (name, delayMs, operation) => {
        rerender({ operation, progress: "playing" });
        const played = listPlayedSounds();

        expect(played).toMatchObject([{ name, delayMs }]);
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

    test("クリアすると、低いビルから順に明るくするのに合わせた音と、全部明るくなった後の和音を鳴らすこと", () => {
      rerender({ operation: null, progress: "clearing" });
      const played = listPlayedSounds();

      expect(played.map(({ name }) => name)).toEqual([
        ...Array.from({ length: size }, () => "cleared-floor"),
        "cleared-finish",
      ]);
      expect(played.map(({ delayMs }) => delayMs)).toEqual([
        ...Array.from({ length: size }, (_, step) =>
          getClearStepOffsetMs(step),
        ),
        getClearFinishOffsetMs(size),
      ]);
    });
  });

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      renderSoundEffects(true);
    });

    test("建てる音をすぐに鳴らすこと", () => {
      rerender({
        operation: createOperation(1, "built", 4),
        progress: "playing",
      });
      const played = listPlayedSounds();

      expect(played).toMatchObject([{ name: "built", delayMs: 0 }]);
    });

    test("クリアすると、和音だけをすぐに鳴らすこと", () => {
      rerender({ operation: null, progress: "clearing" });
      const played = listPlayedSounds();

      expect(played).toMatchObject([{ name: "cleared-finish", delayMs: 0 }]);
    });
  });
});

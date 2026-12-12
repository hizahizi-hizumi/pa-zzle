import { renderHook } from "@testing-library/react";

import type { NurikabeOperation } from "@/games/nurikabe/play/use-nurikabe-play";
import type { NurikabeCell } from "@/games/nurikabe/puzzle/board";
import { useNurikabeSoundEffects } from "@/games/nurikabe/ui/use-nurikabe-sound-effects";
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

/** 横一列に7マスの海が並ぶ盤。左端から波が広がると、最も遠い海は6段目になる。 */
const ROW_WIDTH = 7;
const seaRow: NurikabeCell[] = Array.from({ length: ROW_WIDTH }, () => "sea");

type SoundProps = {
  operation: NurikabeOperation | null;
  progress: GameProgress;
};

function painted(
  id: number,
  cell: NurikabeCell,
  paintedCellCount = 1,
): NurikabeOperation {
  return { id, type: "painted", cellIndex: 0, cell, paintedCellCount };
}

function listPlayedSounds(): {
  name: string | undefined;
  delayMs: number | undefined;
}[] {
  return vi.mocked(playSound).mock.calls.map(([sound, options]) => ({
    name: (sound as SoundEffect).url.match(/([\w-]+)\.flac/)?.[1],
    delayMs: options?.delayMs,
  }));
}

describe("useNurikabeSoundEffects", () => {
  let rerender: (props: SoundProps) => void;

  function renderSoundEffects(reduced: boolean) {
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({ matches: reduced })),
    );
    ({ rerender } = renderHook(
      ({ operation, progress }: SoundProps) =>
        useNurikabeSoundEffects(operation, progress, ROW_WIDTH, 1, seaRow),
      { initialProps: { operation: null, progress: "playing" } as SoundProps },
    ));
  }

  describe("動きを減らさない設定の場合", () => {
    beforeEach(() => {
      renderSoundEffects(false);
    });

    test.each([
      ["島の印", "island", "island-marked"],
      ["空白", "blank", "emptied"],
    ] as const)("%sに変えると、その音を鳴らすこと", (_, cell, name) => {
      rerender({ operation: painted(1, cell), progress: "playing" });

      expect(listPlayedSounds()).toEqual([{ name, delayMs: 0 }]);
    });

    test("海を続けて塗ると、2つのテイクを交互に鳴らすこと", () => {
      for (const id of [1, 2, 3]) {
        rerender({ operation: painted(id, "sea"), progress: "playing" });
      }

      expect(listPlayedSounds().map(({ name }) => name)).toEqual([
        "sea-painted-1",
        "sea-painted-2",
        "sea-painted-1",
      ]);
    });

    test("なぞって数マスが一度に変わると、マスごとの音を間を空けて並べること", () => {
      rerender({ operation: painted(1, "island", 3), progress: "playing" });

      expect(listPlayedSounds()).toEqual([
        { name: "island-marked", delayMs: 0 },
        { name: "island-marked", delayMs: 28 },
        { name: "island-marked", delayMs: 56 },
      ]);
    });

    test("一度に変わったマスが多くても、音は4つまでにすること", () => {
      rerender({ operation: painted(1, "sea", 9), progress: "playing" });

      expect(listPlayedSounds()).toHaveLength(4);
    });

    test("同じ操作の知らせを描き直しても、もう一度は鳴らさないこと", () => {
      const operation = painted(1, "sea");
      rerender({ operation, progress: "playing" });
      rerender({ operation, progress: "playing" });

      expect(listPlayedSounds()).toHaveLength(1);
    });

    test("数字を押すと、数字が揺れ始めた時に押せない音を鳴らすこと", () => {
      rerender({
        operation: { id: 1, type: "rejected", cellIndex: 0 },
        progress: "playing",
      });

      expect(listPlayedSounds()).toEqual([
        { name: "clue-rejected", delayMs: undefined },
      ]);
    });

    test("クリアすると、波が広がる段で段の音を高くしながら5回鳴らし、最も遠い海が光った所で仕上げの音を鳴らすこと", () => {
      rerender({ operation: painted(1, "sea"), progress: "clearing" });

      const clearSoundCalls = vi
        .mocked(playSound)
        .mock.calls.filter(([sound]) =>
          (sound as SoundEffect).url.includes("cleared"),
        );
      // 6段の波は1段 70ms で進み、各マスは変わり始めて 189ms で最も明るく光る。
      expect(
        clearSoundCalls.map(([sound, options]) => ({
          name: (sound as SoundEffect).url.match(/([\w-]+)\.flac/)?.[1],
          delayMs: options?.delayMs,
        })),
      ).toEqual([
        { name: "cleared-step", delayMs: 189 },
        { name: "cleared-step", delayMs: 259 },
        { name: "cleared-step", delayMs: 329 },
        { name: "cleared-step", delayMs: 469 },
        { name: "cleared-step", delayMs: 539 },
        { name: "cleared-finish", delayMs: 609 },
      ]);
      const playbackRates = clearSoundCalls
        .slice(0, 5)
        .map(([, options]) => options?.playbackRate ?? 0);
      for (const [index, rate] of playbackRates.entries()) {
        expect(rate).toBeCloseTo(2 ** ((index * 2) / 12));
      }
    });
  });

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      renderSoundEffects(true);
    });

    test("数字を押しても、数字が揺れないので鳴らさないこと", () => {
      rerender({
        operation: { id: 1, type: "rejected", cellIndex: 0 },
        progress: "playing",
      });

      expect(listPlayedSounds()).toEqual([]);
    });

    test("クリアすると、仕上げの音だけをすぐに鳴らすこと", () => {
      rerender({ operation: painted(1, "sea"), progress: "clearing" });

      expect(
        listPlayedSounds().filter(({ name }) => name?.startsWith("cleared")),
      ).toEqual([{ name: "cleared-finish", delayMs: undefined }]);
    });
  });
});

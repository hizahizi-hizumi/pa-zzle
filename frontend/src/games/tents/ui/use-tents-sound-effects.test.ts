import { renderHook } from "@testing-library/react";
import type { GameProgress } from "@/games/play";
import type { TentsOperation } from "@/games/tents/play/use-tents-play";
import {
  getClearFinishOffsetMs,
  getClearStepPeakMs,
  NIGHT_OFFSET_MS,
} from "@/games/tents/ui/board/clear/clear-timing";
import { useTentsSoundEffects } from "@/games/tents/ui/use-tents-sound-effects";
import { playSound, type SoundEffect } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({
  defineSoundEffect: (url: string) => ({ url }),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
  REPEATED_SOUND_VARIATION: { pitchCents: 30, volumeRatio: 0.12 },
}));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});

afterEach(() => {
  vi.useRealTimers();
  vi.mocked(playSound).mockClear();
  vi.unstubAllGlobals();
});

type SoundProps = {
  operation: TentsOperation | null;
  progress: GameProgress;
};

function listPlayedSounds() {
  return vi.mocked(playSound).mock.calls.map(([sound, options]) => ({
    name: (sound as SoundEffect).url.match(/([\w-]+)\.flac/)?.[1],
    playbackRate: options?.playbackRate,
    varied: options?.variation !== undefined,
  }));
}

describe("useTentsSoundEffects", () => {
  let rerender: (props: SoundProps) => void;
  let result: { current: () => void };

  function renderSoundEffects(reduced: boolean) {
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({ matches: reduced })),
    );
    ({ rerender, result } = renderHook(
      ({ operation, progress }: SoundProps) =>
        useTentsSoundEffects(operation, progress, 3),
      { initialProps: { operation: null, progress: "playing" } as SoundProps },
    ));
  }

  describe("動きを減らさない設定の場合", () => {
    beforeEach(() => {
      renderSoundEffects(false);
    });

    const operationCases = [
      ["tent-pitched", "tent-pitched"],
      ["grass-grown", "grass-grown"],
      ["emptied", "emptied"],
    ] as const;

    test.each(operationCases)(
      "%s の知らせで、行き先の状態の音 %s を高さを散らして鳴らすこと",
      (type, expected) => {
        rerender({
          operation: { id: 1, type, cellIndices: [0] },
          progress: "playing",
        });

        expect(listPlayedSounds()).toEqual([
          {
            name: expected,
            playbackRate: undefined,
            varied: true,
          },
        ]);
      },
    );

    test("同じ知らせを描き直しても、もう一度は鳴らさないこと", () => {
      const operation: TentsOperation = {
        id: 1,
        type: "tent-pitched",
        cellIndices: [0],
      };
      rerender({ operation, progress: "playing" });
      rerender({ operation, progress: "playing" });

      expect(listPlayedSounds()).toHaveLength(1);
    });

    test("クリアで、段ごとに高くなる灯りの音と、仕上げの和音を、演出に合わせた時刻に鳴らすこと", () => {
      rerender({ operation: null, progress: "clearing" });
      const playedCounts = [
        getClearStepPeakMs(0),
        getClearStepPeakMs(1),
        getClearStepPeakMs(2),
        getClearFinishOffsetMs(3),
      ].map((offsetMs, index, offsets) => {
        vi.advanceTimersByTime(offsetMs - (offsets[index - 1] ?? 0));
        return listPlayedSounds().length;
      });

      expect(playedCounts).toEqual([1, 2, 3, 4]);
      expect(listPlayedSounds()).toEqual([
        ...[0, 2, 4].map((semitones) => ({
          name: "clear-step",
          playbackRate: 2 ** (semitones / 12),
          varied: false,
        })),
        { name: "clear-chord", playbackRate: undefined, varied: false },
      ]);
    });
  });

  describe("クリアの音の途中の場合", () => {
    beforeEach(() => {
      renderSoundEffects(false);
      rerender({ operation: null, progress: "clearing" });
      vi.advanceTimersByTime(getClearStepPeakMs(0));
    });

    test("止めると、残りの段と和音を鳴らさないこと", () => {
      result.current();
      vi.runAllTimers();

      const names = listPlayedSounds().map(({ name }) => name);

      expect(names).toEqual(["clear-step"]);
    });
  });

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      renderSoundEffects(true);
    });

    test("クリアで、夜になった盤面に和音だけを鳴らすこと", () => {
      rerender({ operation: null, progress: "clearing" });
      vi.advanceTimersByTime(NIGHT_OFFSET_MS);

      expect(listPlayedSounds()).toEqual([
        {
          name: "clear-chord",
          playbackRate: undefined,
          varied: false,
        },
      ]);
    });
  });
});

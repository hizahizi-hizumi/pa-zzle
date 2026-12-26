import { cleanup, renderHook } from "@testing-library/react";

import type { LoopPuzzleOperation } from "@/games/loop-puzzle/session/operation";
import { useLoopPuzzleSoundEffects } from "@/games/loop-puzzle/ui/use-loop-puzzle-sound-effects";
import type { GameProgress } from "@/games/play";
import { playSound, type SoundEffect } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({
  defineSoundEffect: (url: string) => ({ url }),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
  REPEATED_SOUND_VARIATION: { pitchCents: 30, volumeRatio: 0.12 },
}));

/** 線が 1,000ms で1周太くなる輪。 */
const lineCount = 1_000 / 24;

type SoundProps = {
  operations: readonly LoopPuzzleOperation[];
  progress: GameProgress;
};

const drawn: LoopPuzzleOperation = { type: "line-drawn", edge: 0 };

function listPlayedSounds(): string[] {
  return vi.mocked(playSound).mock.calls.map(function describe([
    sound,
    options,
  ]) {
    const name = (sound as SoundEffect).url.match(/([\w-]+)\.flac/)?.[1];
    return `${name}@${Math.round(options?.delayMs ?? 0)}`;
  });
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["performance"] });
  vi.setSystemTime(0);
});

afterEach(() => {
  cleanup();
  vi.mocked(playSound).mockClear();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("useLoopPuzzleSoundEffects", () => {
  let rerender: (props: SoundProps) => void;

  function renderSoundEffects({
    reduced = false,
    operations = [],
  }: {
    reduced?: boolean;
    operations?: readonly LoopPuzzleOperation[];
  } = {}) {
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({ matches: reduced })),
    );
    ({ rerender } = renderHook(
      (props: SoundProps) =>
        useLoopPuzzleSoundEffects(props.operations, props.progress, lineCount),
      { initialProps: { operations, progress: "playing" } as SoundProps },
    ));
  }

  describe("動きを減らさない設定の場合", () => {
    beforeEach(() => {
      renderSoundEffects();
    });

    test("1度に何本も変わったら、辺ごとに、変わった順に間をずらして鳴らすこと", () => {
      rerender({
        operations: [
          drawn,
          { type: "cross-marked", edge: 1 },
          { type: "emptied", edge: 2 },
        ],
        progress: "playing",
      });

      expect(listPlayedSounds()).toEqual([
        "line-drawn@0",
        "cross-marked@40",
        "emptied@80",
      ]);
    });

    test("なぞりの続きでは、足された辺だけを、前の音と重ならないように鳴らすこと", () => {
      rerender({ operations: [drawn], progress: "playing" });
      vi.advanceTimersByTime(10);
      rerender({
        operations: [drawn, { type: "line-drawn", edge: 1 }],
        progress: "playing",
      });

      expect(listPlayedSounds()).toEqual(["line-drawn@0", "line-drawn@30"]);
    });

    test("待ったで知らせが消えても鳴らさず、同じ辺を引き直したら鳴らすこと", () => {
      rerender({ operations: [drawn], progress: "playing" });
      rerender({ operations: [], progress: "playing" });
      vi.advanceTimersByTime(500);
      rerender({ operations: [{ ...drawn }], progress: "playing" });

      expect(listPlayedSounds()).toEqual(["line-drawn@0", "line-drawn@0"]);
    });

    test("クリアで、線が1周太くなる間に5回上がり、輪の中が明るくなり始める所で和音を鳴らすこと", () => {
      rerender({ operations: [], progress: "clearing" });
      const playbackRates = vi
        .mocked(playSound)
        .mock.calls.map(([, options]) => options?.playbackRate ?? 1);

      expect(listPlayedSounds()).toEqual([
        "clear-step@0",
        "clear-step@200",
        "clear-step@400",
        "clear-step@600",
        "clear-step@800",
        "clear-chord@1000",
      ]);
      expect(playbackRates.slice(0, 5)).toEqual(
        [0, 2, 4, 7, 9].map((semitones) => 2 ** (semitones / 12)),
      );
    });
  });

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      renderSoundEffects({ reduced: true });
    });

    test("クリアで、完成した盤面に和音だけを鳴らすこと", () => {
      rerender({ operations: [], progress: "clearing" });

      expect(listPlayedSounds()).toEqual(["clear-chord@0"]);
    });
  });

  describe("知らせを持つ盤面を開き直した場合", () => {
    beforeEach(() => {
      renderSoundEffects({ operations: [drawn] });
    });

    test("開く前の知らせを鳴らさないこと", () => {
      rerender({ operations: [drawn], progress: "playing" });

      expect(listPlayedSounds()).toEqual([]);
    });
  });
});

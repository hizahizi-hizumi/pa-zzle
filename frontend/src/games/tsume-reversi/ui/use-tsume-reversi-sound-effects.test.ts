import { act, cleanup, renderHook } from "@testing-library/react";

import type { GameProgress } from "@/games/play";
import type { TsumeReversiOperation } from "@/games/tsume-reversi/play/use-tsume-reversi-play";
import type { TsumeReversiSide } from "@/games/tsume-reversi/puzzle/board";
import { createTsumeReversiCellSet } from "@/games/tsume-reversi/puzzle/cell-set";
import { useTsumeReversiSoundEffects } from "@/games/tsume-reversi/ui/use-tsume-reversi-sound-effects";
import { playSound } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({
  REPEATED_SOUND_VARIATION: {},
  defineSoundEffect: (url: string) => ({ url }),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
}));

type SoundProps = {
  operation: TsumeReversiOperation | null;
  progress: GameProgress;
};

/** 左上の角から、裏返る石。 */
function createPlacement(
  flippedCells: readonly number[],
  side: TsumeReversiSide = "black",
): TsumeReversiOperation {
  return {
    id: 1,
    type: "placed",
    placement: {
      side,
      cellIndex: 0,
      flipped: createTsumeReversiCellSet(flippedCells),
    },
  };
}

/** 右へ2つと下へ1つ。1歩の石が2つ、2歩の石が1つ。 */
const threeFlips = createPlacement([1, 2, 6]);
const allFlipsMs = 1_000;

/** 番号違いのテイクを、同じ音とみなす。 */
function listPlayedSounds(): string[] {
  return vi
    .mocked(playSound)
    .mock.calls.map(
      ([sound]) => sound.url.match(/([a-z-]+?)(?:-\d)?\.flac/)?.[1] ?? "",
    );
}

afterEach(() => {
  cleanup();
  vi.mocked(playSound).mockClear();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("useTsumeReversiSoundEffects", () => {
  let rerender: (props: SoundProps) => void;
  let unmount: () => void;

  function renderSoundEffects(reduced: boolean) {
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({ matches: reduced }) as MediaQueryList),
    );
    ({ rerender, unmount } = renderHook<void, SoundProps>(
      ({ operation, progress }) =>
        useTsumeReversiSoundEffects(operation, progress),
      { initialProps: { operation: null, progress: "playing" } },
    ));
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  });

  describe("動かす設定の場合", () => {
    beforeEach(() => {
      renderSoundEffects(false);
    });

    test("石を置くと、置く音の後に、裏返る音を、数ではなく遠さごとに1回ずつ鳴らすこと", () => {
      rerender({ operation: threeFlips, progress: "playing" });
      const playedAtOnce = listPlayedSounds();
      act(() => vi.advanceTimersByTime(allFlipsMs));

      const played = listPlayedSounds();

      expect(playedAtOnce).toEqual(["placed"]);
      expect(played).toEqual(["placed", "flipped", "flipped"]);
    });

    test("裏返る途中で待ったをすると、残りの裏返る音を鳴らさないこと", () => {
      rerender({ operation: threeFlips, progress: "playing" });
      rerender({ operation: null, progress: "playing" });
      act(() => vi.advanceTimersByTime(allFlipsMs));

      const played = listPlayedSounds();

      expect(played).toEqual(["placed"]);
    });

    test("裏返る途中で画面を離れると、残りの裏返る音を鳴らさないこと", () => {
      rerender({ operation: threeFlips, progress: "playing" });
      unmount();
      act(() => vi.advanceTimersByTime(allFlipsMs));

      const played = listPlayedSounds();

      expect(played).toEqual(["placed"]);
    });

    test("白の石は、黒と同じ音を、低く小さく鳴らすこと", () => {
      rerender({
        operation: createPlacement([1], "white"),
        progress: "playing",
      });
      const options = vi.mocked(playSound).mock.calls[0]?.[1];

      expect(listPlayedSounds()).toEqual(["placed"]);
      expect(options?.playbackRate).toBeLessThan(1);
      expect(options?.volume).toBeLessThan(1);
    });

    test("置けないマスを押すと、置けない音だけを鳴らすこと", () => {
      rerender({
        operation: { id: 1, type: "rejected", cellIndex: 9 },
        progress: "playing",
      });

      const played = listPlayedSounds();

      expect(played).toEqual(["rejected"]);
    });

    test("クリアすると、石が回る波に合わせた音の最後に、閉じる音を鳴らすこと", () => {
      rerender({ operation: threeFlips, progress: "playing" });
      vi.mocked(playSound).mockClear();
      rerender({ operation: threeFlips, progress: "clearing" });
      const delays = vi
        .mocked(playSound)
        .mock.calls.map(([, options]) => options?.delayMs ?? 0);

      const played = listPlayedSounds();

      expect(played).toEqual([...Array(6).fill("flipped"), "all-black"]);
      expect(delays).toEqual(delays.toSorted((left, right) => left - right));
    });
  });

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      renderSoundEffects(true);
      rerender({ operation: threeFlips, progress: "playing" });
      vi.mocked(playSound).mockClear();
    });

    test("クリアすると、閉じる音だけを鳴らすこと", () => {
      rerender({ operation: threeFlips, progress: "clearing" });

      const played = listPlayedSounds();

      expect(played).toEqual(["all-black"]);
    });
  });
});

import { renderHook } from "@testing-library/react";

import type { WaterSortOperation } from "@/games/water-sort/play/use-water-sort-play";
import { getPourTiming } from "@/games/water-sort/ui/board/pour/pour-timing";
import {
  _private,
  useWaterSortSoundEffects,
} from "@/games/water-sort/ui/use-water-sort-sound-effects";
import { playSound } from "@/lib/audio/sound-effects";
import { REFUSAL_NUDGE_PEAK_MS } from "@/lib/motion";

vi.mock("@/lib/audio/sound-effects", () => ({
  cancelPendingSounds: vi.fn(),
  defineSoundEffect: (url: string) => ({ url }),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
  REPEATED_SOUND_VARIATION: {},
}));

const { getPourDropPlaybackRate, getSealPlaybackRate } = _private;

afterEach(() => {
  vi.clearAllMocks();
});

function getPlayedSoundNames(): string[] {
  return vi.mocked(playSound).mock.calls.map(
    ([sound]) =>
      String((sound as { url?: string }).url)
        .split("/")
        .at(-1) ?? "",
  );
}

function getPlayedSoundDelays(): (number | undefined)[] {
  return vi.mocked(playSound).mock.calls.map(([, options]) => options?.delayMs);
}

describe("useWaterSortSoundEffects", () => {
  function playOperations(operations: readonly WaterSortOperation[]) {
    const { rerender } = renderHook<
      void,
      { operation: WaterSortOperation | null }
    >(({ operation }) => useWaterSortSoundEffects(operation, "playing"), {
      initialProps: { operation: null },
    });
    for (const operation of operations) {
      rerender({ operation });
    }
  }

  test("注ぎ元を選ぶ手と、選ぶのをやめる手には、音を鳴らさないこと", () => {
    playOperations([
      { id: 1, type: "source-selected", bottleIndex: 0 },
      { id: 2, type: "source-deselected", bottleIndex: 0 },
    ]);

    expect(playSound).not.toHaveBeenCalled();
  });

  test("注げなかった手には、試験管が寄る音を鳴らすこと", () => {
    playOperations([
      { id: 1, type: "source-selected", bottleIndex: 0 },
      { id: 2, type: "invalid", bottleIndex: 1 },
    ]);

    expect(getPlayedSoundNames()).toEqual(["tube-rattle.flac"]);
    expect(getPlayedSoundDelays()).toEqual([REFUSAL_NUDGE_PEAK_MS]);
  });

  describe("注ぎ先がそろわない注ぎの場合", () => {
    const pouredThreeSlots: WaterSortOperation = {
      id: 2,
      type: "poured",
      sourceBottleIndex: 0,
      destinationBottleIndex: 1,
      stateBefore: [[1, 0, 0, 0], [1], []],
      stateAfter: [[1], [1, 0, 0, 0], []],
      isClearingMove: false,
    };

    test("注ぐ段の数によらず、水の音を1つだけ、液が移り始めるのに合わせて鳴らすこと", () => {
      playOperations([pouredThreeSlots]);

      expect(getPlayedSoundNames()).toEqual([
        expect.stringMatching(/^pour-drop-\d\.flac$/),
      ]);
      expect(getPlayedSoundDelays()).toEqual([getPourTiming(3).flowStartMs]);
    });
  });

  describe("注ぎ先がそろう注ぎの場合", () => {
    const pouredAndSealed: WaterSortOperation = {
      id: 3,
      type: "poured",
      sourceBottleIndex: 0,
      destinationBottleIndex: 1,
      stateBefore: [[1, 0], [0, 0], []],
      stateAfter: [[1], [0, 0, 0, 0], []],
      isClearingMove: false,
    };

    test("水の音に続けて、栓の音を1つ鳴らすこと", () => {
      playOperations([pouredAndSealed]);

      expect(getPlayedSoundNames()).toEqual([
        expect.stringMatching(/^pour-drop-\d\.flac$/),
        "stopper-pop.flac",
      ]);
    });
  });

  describe("続けて注いだ場合", () => {
    const pours: WaterSortOperation[] = [1, 2, 3].map((id) => ({
      id,
      type: "poured",
      sourceBottleIndex: 0,
      destinationBottleIndex: 2,
      stateBefore: [[0, 1], [1, 0], []],
      stateAfter: [[0], [1, 0], [1]],
      isClearingMove: false,
    }));

    test("水の音の素材を入れ替えて鳴らすこと", () => {
      playOperations(pours);

      expect(new Set(getPlayedSoundNames()).size).toBe(3);
    });
  });
});

describe("getPourDropPlaybackRate", () => {
  const filledSlotCounts = [1, 2, 3, 4];

  test("注ぎ先の液面が高いほど、水の音を高く鳴らすこと", () => {
    const rates = filledSlotCounts.map((count) =>
      getPourDropPlaybackRate(count),
    );

    expect(rates[0]).toBe(1);
    expect(rates).toEqual([...rates].sort((a, b) => a - b));
    expect(new Set(rates).size).toBe(filledSlotCounts.length);
  });
});

describe("getSealPlaybackRate", () => {
  describe("色が音階の段より少ない盤面の場合", () => {
    const sealedOne = [[0, 0, 0, 0], [1, 2, 1], [2, 1, 2], []];
    const sealedTwo = [
      [0, 0, 0, 0],
      [1, 1, 1, 1],
      [2, 2],
      [2, 2],
    ];
    const sealedAll = [[0, 0, 0, 0], [1, 1, 1, 1], [2, 2, 2, 2], []];

    test("そろった試験管が増えるたびに、音階を1段ずつ上がること", () => {
      const rates = [sealedOne, sealedTwo, sealedAll].map((state) =>
        getSealPlaybackRate(state),
      );

      expect(rates).toEqual([1, 2 ** (2 / 12), 2 ** (4 / 12)]);
    });
  });

  describe("色が音階の段より多い盤面の場合", () => {
    const colors = Array.from({ length: 12 }, (_, color) => color);
    const sealedCounts = [1, 6, 12];
    const states = sealedCounts.map((sealedCount) =>
      colors.map((color) =>
        color < sealedCount ? [color, color, color, color] : [color],
      ),
    );

    test("最初の1本を最も低い段、最後の1本を1オクターブ上の段で鳴らすこと", () => {
      const rates = states.map((state) => getSealPlaybackRate(state));

      expect(rates[0]).toBe(1);
      expect(rates[1]).toBeGreaterThan(1);
      expect(rates[2]).toBe(2);
    });
  });
});

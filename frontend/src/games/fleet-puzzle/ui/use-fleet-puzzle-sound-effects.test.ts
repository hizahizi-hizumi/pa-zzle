import { renderHook } from "@testing-library/react";

import type { FleetPuzzleOperation } from "@/games/fleet-puzzle/play/operation";
import type { FleetPuzzleShipDecision } from "@/games/fleet-puzzle/play/ship-decision";
import {
  getClearFinishOffsetMs,
  getClearStepOffsetMs,
} from "@/games/fleet-puzzle/ui/board/clear/clear-steps";
import { CLEAR_STEP_PEAK_MS } from "@/games/fleet-puzzle/ui/board/clear/FleetPuzzleClearAnimation";
import { useFleetPuzzleSoundEffects } from "@/games/fleet-puzzle/ui/use-fleet-puzzle-sound-effects";
import type { GameProgress } from "@/games/play";
import { playSound, type SoundEffect } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({
  defineSoundEffect: (url: string) => ({ url }),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
  REPEATED_SOUND_VARIATION: { pitchCents: 30, volumeRatio: 0.12 },
}));

type SoundProps = {
  operation: FleetPuzzleOperation | null;
  shipDecision?: FleetPuzzleShipDecision | null;
  progress: GameProgress;
};

function listPlayedSounds() {
  return vi.mocked(playSound).mock.calls.map(([sound, options]) => ({
    name: (sound as SoundEffect).url.match(/([\w-]+)\.flac/)?.[1],
    ...options,
  }));
}

const varied = { variation: { pitchCents: 30, volumeRatio: 0.12 } };

describe("useFleetPuzzleSoundEffects", () => {
  let rerender: (props: SoundProps) => void;
  let nowMs = 0;

  function renderSoundEffects(reduced: boolean) {
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({ matches: reduced })),
    );
    ({ rerender } = renderHook(
      ({ operation, shipDecision = null, progress }: SoundProps) =>
        useFleetPuzzleSoundEffects(operation, shipDecision, progress, 3),
      { initialProps: { operation: null, progress: "playing" } as SoundProps },
    ));
  }

  function notify(operation: FleetPuzzleOperation) {
    rerender({ operation, progress: "playing" });
  }

  beforeEach(() => {
    // 前のテストのなぞりの音から、間隔が十分に空いた時刻で始める。
    nowMs += 1_000;
    vi.spyOn(performance, "now").mockImplementation(() => nowMs);
  });

  afterEach(() => {
    vi.mocked(playSound).mockClear();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  describe("動きを減らさない設定の場合", () => {
    beforeEach(() => {
      renderSoundEffects(false);
    });

    test.each(["ship-placed", "water-placed", "emptied"] as const)(
      "%s の知らせで、行き先の状態の音を高さを散らして鳴らすこと",
      (type) => {
        notify({ id: 1, type, cellIndices: [0] });

        expect(listPlayedSounds()).toEqual([{ name: type, ...varied }]);
      },
    );

    test("合っていない数字を押した知らせで、断る音を鳴らすこと", () => {
      notify({ id: 1, type: "line-rejected", line: { axis: "row", index: 0 } });

      expect(listPlayedSounds()).toEqual([{ name: "clue-refused" }]);
    });

    test("最初から見えているマスを押した知らせで、動かせない音を鳴らすこと", () => {
      notify({ id: 1, type: "given-pressed", cellIndex: 0 });

      expect(listPlayedSounds()).toEqual([{ name: "given-pressed" }]);
    });

    const filledCases = [
      [2, [[0, 1]]],
      [
        3,
        [
          [0, 1],
          [28, 0.7],
        ],
      ],
      [
        6,
        [
          [0, 1],
          [28, 0.7],
          [56, 0.5],
        ],
      ],
    ] as const;

    test.each(filledCases)(
      "数字を押して入った %s マスの海を、弱めながらずらした粒で鳴らすこと",
      (cellCount, drops) => {
        notify({
          id: 1,
          type: "line-filled",
          line: { axis: "row", index: 0 },
          cellIndices: Array.from({ length: cellCount }, (_, index) => index),
        });

        expect(listPlayedSounds()).toEqual(
          drops.map(([delayMs, volume]) => ({
            name: "water-placed",
            delayMs,
            volume,
            ...varied,
          })),
        );
      },
    );

    test("クリアで、段ごとに高くなる船の音と、仕上げの和音を演出に合わせて鳴らすこと", () => {
      rerender({ operation: null, progress: "clearing" });

      expect(listPlayedSounds()).toEqual([
        ...[0, 2, 4].map((semitones, step) => ({
          name: "clear-step",
          delayMs: getClearStepOffsetMs(step) + CLEAR_STEP_PEAK_MS,
          playbackRate: 2 ** (semitones / 12),
        })),
        { name: "clear-chord", delayMs: getClearFinishOffsetMs(3) },
      ]);
    });
  });

  describe("船が決まった場合", () => {
    const waterPlaced: FleetPuzzleOperation = {
      id: 5,
      type: "water-placed",
      cellIndices: [0],
    };

    beforeEach(() => {
      renderSoundEffects(false);
    });

    test("同じ瞬間の操作の音に替えて、決まった音だけを鳴らすこと", () => {
      rerender({
        operation: waterPlaced,
        shipDecision: { id: 0, ships: [[1, 2, 3]], operationId: 5 },
        progress: "playing",
      });

      expect(listPlayedSounds()).toEqual([
        { name: "ship-decided", playbackRate: 1 },
      ]);
    });

    test.each([
      [
        "合っていない数字",
        { id: 5, type: "line-rejected", line: { axis: "row", index: 0 } },
        "clue-refused",
      ],
      [
        "最初から見えているマス",
        { id: 5, type: "given-pressed", cellIndex: 0 },
        "given-pressed",
      ],
    ] as const)(
      "%s を押したのと同じ瞬間なら、その音だけを鳴らし、決まった音は鳴らさないこと",
      (_, operation, name) => {
        rerender({
          operation,
          shipDecision: { id: 0, ships: [[1, 2, 3]], operationId: 5 },
          progress: "playing",
        });

        expect(listPlayedSounds()).toEqual([{ name }]);
      },
    );

    test("待ってから決まったときは、置いた音の後に決まった音を鳴らすこと", () => {
      notify(waterPlaced);
      rerender({
        operation: waterPlaced,
        shipDecision: { id: 0, ships: [[1, 2, 3]], operationId: null },
        progress: "playing",
      });

      expect(listPlayedSounds().map(({ name }) => name)).toEqual([
        "water-placed",
        "ship-decided",
      ]);
    });

    test("同時に何隻決まっても、いちばん長い船の高さで1回だけ鳴らすこと", () => {
      rerender({
        operation: waterPlaced,
        shipDecision: { id: 0, ships: [[9], [1, 2, 3, 4]], operationId: 5 },
        progress: "playing",
      });

      expect(listPlayedSounds()).toEqual([
        { name: "ship-decided", playbackRate: 2 ** (-2 / 12) },
      ]);
    });

    test("長い船ほど低く鳴らすこと", () => {
      [1, 2, 3, 4, 5].forEach((length, id) => {
        rerender({
          operation: waterPlaced,
          shipDecision: {
            id,
            ships: [Array.from({ length }, (_, cellIndex) => cellIndex)],
            operationId: null,
          },
          progress: "playing",
        });
      });
      const rates = listPlayedSounds()
        .filter(({ name }) => name === "ship-decided")
        .map(({ playbackRate }) => playbackRate ?? 1);

      expect(rates).toHaveLength(5);
      expect(rates).toEqual([...rates].sort((left, right) => right - left));
    });
  });

  describe("なぞって船を続けて塗っている場合", () => {
    beforeEach(() => {
      renderSoundEffects(false);
      notify({ id: 1, type: "ship-placed", cellIndices: [0] });
      vi.mocked(playSound).mockClear();
    });

    const intervalCases = [
      [79, 0],
      [80, 1],
    ] as const;

    test.each(intervalCases)(
      "%s ミリ秒後に塗った次のマスの音を、%s 回鳴らすこと",
      (elapsedMs, count) => {
        nowMs += elapsedMs;
        notify({ id: 2, type: "ship-placed", cellIndices: [1] });

        expect(listPlayedSounds()).toHaveLength(count);
      },
    );

    test("すぐ後でも、違う状態にした音は鳴らすこと", () => {
      notify({ id: 2, type: "water-placed", cellIndices: [0] });

      expect(listPlayedSounds()).toEqual([{ name: "water-placed", ...varied }]);
    });
  });

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      renderSoundEffects(true);
    });

    test.each([
      [
        "合っていない数字",
        { id: 1, type: "line-rejected", line: { axis: "row", index: 0 } },
        "clue-refused",
      ],
      [
        "最初から見えているマス",
        { id: 1, type: "given-pressed", cellIndex: 0 },
        "given-pressed",
      ],
    ] as const)(
      "%s を押した知らせで、枠か錠を見せるのに合わせて音を鳴らすこと",
      (_, operation, name) => {
        notify(operation);

        expect(listPlayedSounds()).toEqual([{ name }]);
      },
    );

    test("クリアで、霧の晴れた盤面に和音だけを鳴らすこと", () => {
      rerender({ operation: null, progress: "clearing" });

      expect(listPlayedSounds()).toEqual([{ name: "clear-chord", delayMs: 0 }]);
    });
  });
});

import { renderHook } from "@testing-library/react";

import type { LineConnectPlayNotice } from "@/games/line-connect/play/use-line-connect-play";
import { useLineConnectSoundEffects } from "@/games/line-connect/ui/use-line-connect-sound-effects";
import type { GameProgress } from "@/games/play";
import { CLEAR_LEAD_MS } from "@/games/play-motion";
import { playSound, type SoundEffect } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({
  cancelPendingSounds: vi.fn(),
  defineSoundEffect: (url: string) => ({ url }),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
  REPEATED_SOUND_VARIATION: { pitchCents: 30, volumeRatio: 0.12 },
}));

type SoundProps = {
  notice: LineConnectPlayNotice | null;
  progress: GameProgress;
};

function listPlayedSounds() {
  return vi
    .mocked(playSound)
    .mock.calls.map(
      ([sound]) => (sound as SoundEffect).url.match(/([\w-]+)\.flac/)?.[1],
    );
}

describe("useLineConnectSoundEffects", () => {
  let rerender: (props: SoundProps) => void;

  function renderSoundEffects(reduced: boolean) {
    vi.stubGlobal("matchMedia", () => ({ matches: reduced }));
    ({ rerender } = renderHook(
      ({ notice, progress }: SoundProps) =>
        useLineConnectSoundEffects(notice, progress),
      { initialProps: { notice: null, progress: "playing" } as SoundProps },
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

    const noticeCases = [
      [
        "延びた",
        { id: 1, change: "extended", line: 0, head: 1 },
        ["thread-drawn"],
      ],
      [
        "縮んだ",
        { id: 1, change: "shortened", line: 0, head: 1 },
        ["thread-pulled"],
      ],
      ["切った", { id: 1, change: "cut", line: 0, head: 1 }, ["thread-cut"]],
      ["つながった", { id: 1, change: "connected", line: 0 }, ["thread-tied"]],
      [
        "進めない",
        { id: 1, change: "blocked", cell: null, reason: "outside-board" },
        ["blocked"],
      ],
      ["待った", { id: 1, change: "undone" }, []],
    ] as const;

    test.each(noticeCases)(
      "%s知らせに、決めた音だけを鳴らすこと",
      (_, notice, expected) => {
        rerender({ notice, progress: "playing" });

        expect(listPlayedSounds()).toEqual(expected);
      },
    );

    test("クリアで、盤が変わり始める時刻に和音を1回だけ鳴らすこと", () => {
      rerender({ notice: null, progress: "clearing" });
      const delays = vi
        .mocked(playSound)
        .mock.calls.map(([, options]) => options?.delayMs);

      expect(listPlayedSounds()).toEqual(["clear-finish"]);
      expect(delays).toEqual([CLEAR_LEAD_MS]);
    });
  });

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      renderSoundEffects(true);
    });

    const blockedCases = [
      ["先端が寄るだけの知らせでは鳴らさない", "outside-board", null, []],
      ["印の出る知らせでは鳴らす", "other-terminal", 3, ["blocked"]],
    ] as const;

    test.each(blockedCases)("%sこと", (_, reason, cell, expected) => {
      rerender({
        notice: { id: 1, change: "blocked", cell, reason },
        progress: "playing",
      });

      expect(listPlayedSounds()).toEqual(expected);
    });

    test("クリアで、完成した盤面に和音だけを鳴らすこと", () => {
      rerender({ notice: null, progress: "clearing" });

      expect(listPlayedSounds()).toEqual(["clear-finish"]);
    });
  });
});

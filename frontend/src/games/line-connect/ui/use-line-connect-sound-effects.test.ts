import { renderHook } from "@testing-library/react";

import type { LineConnectPlayNotice } from "@/games/line-connect/play/use-line-connect-play";
import { getClearFinishMs } from "@/games/line-connect/ui/board/clear/clear-timeline";
import { useLineConnectSoundEffects } from "@/games/line-connect/ui/use-line-connect-sound-effects";
import type { GameProgress } from "@/games/play";
import { playSound, type SoundEffect } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({
  defineSoundEffect: (url: string) => ({ url }),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
  REPEATED_SOUND_VARIATION: { pitchCents: 30, volumeRatio: 0.12 },
}));

type SoundProps = {
  notice: LineConnectPlayNotice | null;
  progress: GameProgress;
};

const LINE_COUNT = 4;

function listPlayedSounds() {
  return vi.mocked(playSound).mock.calls.map(([sound, options]) => ({
    name: (sound as SoundEffect).url.match(/([\w-]+)\.flac/)?.[1],
    delayMs: options?.delayMs,
  }));
}

describe("useLineConnectSoundEffects", () => {
  let rerender: (props: SoundProps) => void;

  function renderSoundEffects(reduced: boolean) {
    vi.stubGlobal("matchMedia", () => ({ matches: reduced }));
    ({ rerender } = renderHook(
      ({ notice, progress }: SoundProps) =>
        useLineConnectSoundEffects(notice, progress, LINE_COUNT),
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

        expect(listPlayedSounds().map(({ name }) => name)).toEqual(expected);
      },
    );

    test("クリアで、糸をはじく音を順に鳴らし、布が埋まる時刻に和音で終えること", () => {
      rerender({ notice: null, progress: "clearing" });
      const sounds = listPlayedSounds();
      const delays = sounds.map(({ delayMs }) => delayMs!);

      expect(sounds.map(({ name }) => name)).toEqual([
        ...Array.from({ length: 5 }, () => "clear-pluck"),
        "clear-finish",
      ]);
      expect(delays).toEqual(delays.toSorted((left, right) => left - right));
      expect(delays.at(-1)).toBe(getClearFinishMs(LINE_COUNT));
    });
  });

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      renderSoundEffects(true);
    });

    const blockedCases = [
      ["先端が揺れるだけの知らせでは鳴らさない", "outside-board", null, []],
      ["印の出る知らせでは鳴らす", "other-terminal", 3, ["blocked"]],
    ] as const;

    test.each(blockedCases)("%sこと", (_, reason, cell, expected) => {
      rerender({
        notice: { id: 1, change: "blocked", cell, reason },
        progress: "playing",
      });

      expect(listPlayedSounds().map(({ name }) => name)).toEqual(expected);
    });

    test("クリアで、刺し上がった布に和音だけを鳴らすこと", () => {
      rerender({ notice: null, progress: "clearing" });

      expect(listPlayedSounds()).toEqual([
        { name: "clear-finish", delayMs: undefined },
      ]);
    });
  });
});

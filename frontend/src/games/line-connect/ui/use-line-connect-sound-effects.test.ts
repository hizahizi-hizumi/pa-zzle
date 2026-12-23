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
  return vi
    .mocked(playSound)
    .mock.calls.map(
      ([sound]) => (sound as SoundEffect).url.match(/([\w-]+)\.flac/)?.[1],
    );
}

describe("useLineConnectSoundEffects", () => {
  let rerender: (props: SoundProps) => void;
  let skipClearSound: () => void;

  function renderSoundEffects(reduced: boolean) {
    vi.stubGlobal("matchMedia", () => ({ matches: reduced }));
    const rendered = renderHook(
      ({ notice, progress }: SoundProps) =>
        useLineConnectSoundEffects(notice, progress, LINE_COUNT),
      { initialProps: { notice: null, progress: "playing" } as SoundProps },
    );
    rerender = rendered.rerender;
    skipClearSound = rendered.result.current.skipClearSound;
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
      [
        "切った",
        { id: 1, change: "cut", cuts: [], line: 0, head: 1 },
        ["thread-cut"],
      ],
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

    describe("クリアした場合", () => {
      beforeEach(() => {
        vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
        rerender({ notice: null, progress: "clearing" });
      });

      afterEach(() => {
        vi.useRealTimers();
      });

      test("糸をはじく音を順に鳴らし、布の縁が閉じる時刻に和音で終えること", () => {
        vi.advanceTimersByTime(getClearFinishMs(LINE_COUNT) - 1);
        const beforeFinish = listPlayedSounds();
        vi.advanceTimersByTime(1);

        expect(beforeFinish).toEqual(
          Array.from({ length: 5 }, () => "clear-pluck"),
        );
        expect(listPlayedSounds()).toEqual([...beforeFinish, "clear-finish"]);
      });

      test("演出を飛ばすと、残りのはじく音を鳴らさず、すぐ和音で終えること", () => {
        skipClearSound();
        const atSkip = listPlayedSounds();
        vi.runAllTimers();

        expect(atSkip).toEqual(["clear-finish"]);
        expect(listPlayedSounds()).toEqual(atSkip);
      });

      describe("和音まで鳴り終えている場合", () => {
        let playedSounds: ReturnType<typeof listPlayedSounds>;

        beforeEach(() => {
          vi.runAllTimers();
          playedSounds = listPlayedSounds();
        });

        test("演出を飛ばしても、もう一度鳴らさないこと", () => {
          skipClearSound();
          const afterSkip = listPlayedSounds();

          expect(afterSkip).toEqual(playedSounds);
        });
      });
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

      expect(listPlayedSounds()).toEqual(expected);
    });

    test("クリアで、刺し上がった布に和音だけを鳴らすこと", () => {
      rerender({ notice: null, progress: "clearing" });

      expect(listPlayedSounds()).toEqual(["clear-finish"]);
    });
  });
});

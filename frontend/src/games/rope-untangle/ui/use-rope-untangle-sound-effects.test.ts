import { cleanup, renderHook } from "@testing-library/react";

import type { GameProgress } from "@/games/play";
import type { RopeUntanglePlayNotice } from "@/games/rope-untangle/play/board-play-state";
import { CLEAR_FINISH_MS } from "@/games/rope-untangle/ui/board/clear/clear-ripple";
import { SLIDE_MS } from "@/games/rope-untangle/ui/board/rope-motion";
import { useRopeUntangleSoundEffects } from "@/games/rope-untangle/ui/use-rope-untangle-sound-effects";
import { playSound } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({
  defineSoundEffect: (url: string) => ({ url }),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
  REPEATED_SOUND_VARIATION: { pitchCents: 30, volumeRatio: 0.12 },
}));

type SoundProps = {
  notice: RopeUntanglePlayNotice | null;
  progress: GameProgress;
};

function listPlayedSounds() {
  return vi
    .mocked(playSound)
    .mock.calls.map(([sound, options]) => [
      sound.url.match(/([\w-]+)\.flac/)?.[1],
      options?.delayMs ?? 0,
    ]);
}

describe("useRopeUntangleSoundEffects", () => {
  let rerender: (props: SoundProps) => void;
  let skipClearSound: () => void;

  function renderSoundEffects(reduced: boolean) {
    vi.stubGlobal("matchMedia", () => ({ matches: reduced }));
    const rendered = renderHook(
      ({ notice, progress }: SoundProps) =>
        useRopeUntangleSoundEffects(notice, progress),
      { initialProps: { notice: null, progress: "playing" } as SoundProps },
    );
    rerender = rendered.rerender;
    ({ skipClearSound } = rendered.result.current);
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  });

  afterEach(() => {
    cleanup();
    vi.mocked(playSound).mockClear();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  const movedByPress: RopeUntanglePlayNotice = {
    type: "moved",
    id: 1,
    carried: false,
    untangled: true,
  };

  describe("動きを減らさない設定の場合", () => {
    beforeEach(() => {
      renderSoundEffects(false);
    });

    const noticeCases = [
      [
        "運んで差した",
        { type: "moved", id: 1, carried: true, untangled: false },
        [["rope-plugged", 0]],
      ],
      [
        "穴を押して動かし、ほどけた",
        movedByPress,
        [
          ["rope-plugged", SLIDE_MS],
          ["rope-untangled", SLIDE_MS + 60],
        ],
      ],
      [
        "動かせない端を押した",
        { type: "blocked", id: 1, hole: 3, block: { reason: "pinned" } },
        [["rope-held", 0]],
      ],
      ["ふさがった穴で離した", { type: "refused", id: 1 }, [["rope-held", 0]]],
    ] as const;

    test.each(noticeCases)(
      "%s知らせに、盤の動きに合わせた時刻で、決めた音だけを鳴らすこと",
      (_, notice, expected) => {
        rerender({ notice, progress: "playing" });

        const played = listPlayedSounds();

        expect(played).toEqual(expected);
      },
    );

    describe("クリアした場合", () => {
      beforeEach(() => {
        rerender({ notice: null, progress: "clearing" });
      });

      test("弾みが輪を回る間に栓の音を5回鳴らし、両回りが出会う時刻に和音で終えること", () => {
        vi.advanceTimersByTime(CLEAR_FINISH_MS - 1);
        const beforeFinish = listPlayedSounds().map(([name]) => name);
        vi.advanceTimersByTime(1);

        const played = listPlayedSounds().map(([name]) => name);

        expect(beforeFinish).toEqual(
          Array.from({ length: 5 }, () => "clear-peg"),
        );
        expect(played).toEqual([...beforeFinish, "clear-finish"]);
      });

      test("演出を飛ばすと、残りの栓の音を鳴らさず、すぐ和音で終えること", () => {
        skipClearSound();
        const atSkip = listPlayedSounds().map(([name]) => name);
        vi.runAllTimers();

        const played = listPlayedSounds().map(([name]) => name);

        expect(atSkip).toEqual(["clear-finish"]);
        expect(played).toEqual(atSkip);
      });

      test("演出の途中で遊び直すと、残りの音を鳴らさないこと", () => {
        rerender({ notice: null, progress: "playing" });
        vi.runAllTimers();

        const played = listPlayedSounds();

        expect(played).toEqual([]);
      });

      test("和音まで鳴り終えた後に飛ばしても、もう一度鳴らさないこと", () => {
        vi.runAllTimers();
        const beforeSkip = listPlayedSounds();
        skipClearSound();

        const played = listPlayedSounds();

        expect(played).toEqual(beforeSkip);
      });
    });
  });

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      renderSoundEffects(true);
    });

    test("端が滑らずに移るので、差す音を待たせないこと", () => {
      rerender({ notice: movedByPress, progress: "playing" });

      const played = listPlayedSounds();

      expect(played).toEqual([
        ["rope-plugged", 0],
        ["rope-untangled", 60],
      ]);
    });

    test("クリアで、ほどけた盤に和音だけを鳴らすこと", () => {
      rerender({ notice: null, progress: "clearing" });

      const played = listPlayedSounds();

      expect(played).toEqual([["clear-finish", 0]]);
    });
  });
});

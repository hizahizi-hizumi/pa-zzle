import { renderHook } from "@testing-library/react";

import type { GameProgress } from "@/games/play";
import type { ShikakuOperation } from "@/games/shikaku/play/shikaku-play-state";
import {
  getClearFinishOffsetMs,
  getClearStepLightMs,
} from "@/games/shikaku/ui/board/clear/ShikakuClearAnimation";
import { useShikakuSoundEffects } from "@/games/shikaku/ui/use-shikaku-sound-effects";
import {
  playLayeredSound,
  playSound,
  type SoundEffect,
} from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({
  defineSoundEffect: (url: string) => ({ url }),
  playSound: vi.fn(),
  playLayeredSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
  REPEATED_SOUND_VARIATION: { pitchCents: 30, volumeRatio: 0.12 },
}));

type SoundProps = {
  operation: ShikakuOperation | null;
  progress: GameProgress;
};

const rectangle = { top: 0, left: 0, height: 1, width: 2 };

function getSoundName({ url }: SoundEffect): string | undefined {
  return url.match(/([\w-]+)\.flac/)?.[1];
}

function listPlayedSounds() {
  return vi.mocked(playSound).mock.calls.map(([sound, options]) => ({
    name: getSoundName(sound),
    delayMs: options?.delayMs,
    playbackRate: options?.playbackRate,
  }));
}

function listLayeredSounds() {
  return vi
    .mocked(playLayeredSound)
    .mock.calls.map(([layers]) =>
      layers.map(({ sound }) => getSoundName(sound)),
    );
}

afterEach(() => {
  vi.clearAllMocks();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("useShikakuSoundEffects", () => {
  let rerender: (props: SoundProps) => void;
  let playDraftSound: () => void;

  function renderSoundEffects(reduced: boolean) {
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({ matches: reduced })),
    );
    const rendered = renderHook(
      ({ operation, progress }: SoundProps) =>
        useShikakuSoundEffects(operation, progress, 2),
      { initialProps: { operation: null, progress: "playing" } as SoundProps },
    );
    rerender = rendered.rerender;
    playDraftSound = rendered.result.current.playDraftSound;
  }

  describe("動きを減らさない設定の場合", () => {
    beforeEach(() => {
      renderSoundEffects(false);
    });

    const drawnCases = [
      ["決まりに合う", "dining", ["walled", "furnished"]],
      ["決まりに反した", null, ["walled"]],
    ] as const;

    test.each(drawnCases)(
      "%s 四角を引くと、壁を引く音と、部屋になったときだけ家具を置く音を鳴らすこと",
      (_, roomKind, expected) => {
        rerender({
          operation: {
            id: 1,
            type: "drawn",
            rectangle: { ...rectangle, roomKind },
          },
          progress: "playing",
        });

        expect(listLayeredSounds()).toEqual([expected]);
      },
    );

    const removedCases = [
      ["部屋", "dining"],
      ["赤い四角", null],
    ] as const;

    test.each(removedCases)(
      "%s を消すと、消しゴムの音を鳴らすこと",
      (_, roomKind) => {
        rerender({
          operation: {
            id: 1,
            type: "removed",
            rectangle: { ...rectangle, roomKind },
          },
          progress: "playing",
        });

        expect(listPlayedSounds()).toMatchObject([{ name: "erased" }]);
      },
    );

    test.each(["undone", "restarted"] as const)(
      "%s では鳴らさないこと",
      (type) => {
        rerender({
          operation: { id: 1, type, rectangle: null },
          progress: "playing",
        });

        expect(listPlayedSounds()).toEqual([]);
        expect(listLayeredSounds()).toEqual([]);
      },
    );

    test("なぞる音を、前の音から40ms 未満では重ねないこと", () => {
      const now = vi.spyOn(performance, "now");
      for (const time of [1_000, 1_039, 1_040]) {
        now.mockReturnValue(time);
        playDraftSound();
      }

      expect(listPlayedSounds().map(({ name }) => name)).toEqual([
        "traced",
        "traced",
      ]);
    });

    test("クリアで、段ごとに高くなる音と、玄関の戸が閉まる音を演出に合わせて鳴らすこと", () => {
      rerender({ operation: null, progress: "clearing" });

      expect(listPlayedSounds()).toEqual([
        {
          name: "lit",
          delayMs: getClearStepLightMs(0),
          playbackRate: 1,
        },
        {
          name: "lit",
          delayMs: getClearStepLightMs(1),
          playbackRate: 2 ** (2 / 12),
        },
        {
          name: "housed",
          delayMs: getClearFinishOffsetMs(2),
          playbackRate: undefined,
        },
      ]);
    });
  });

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      renderSoundEffects(true);
    });

    test("クリアで、玄関の戸が閉まる音だけを鳴らすこと", () => {
      rerender({ operation: null, progress: "clearing" });

      expect(listPlayedSounds()).toEqual([
        { name: "housed", delayMs: undefined, playbackRate: undefined },
      ]);
    });
  });
});

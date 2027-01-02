import { renderHook } from "@testing-library/react";

import type { PipePuzzleOperation } from "@/games/pipe-puzzle/play/operation";
import {
  PIPE_TURN_MS,
  WATER_FLOW_MS,
} from "@/games/pipe-puzzle/ui/board/pipe-timing";
import { usePipePuzzleSoundEffects } from "@/games/pipe-puzzle/ui/use-pipe-puzzle-sound-effects";
import type { GameProgress } from "@/games/play";
import { playSound } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({
  REPEATED_SOUND_VARIATION: {},
  defineSoundEffect: (url: string) => ({ url }),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
}));

afterEach(() => {
  vi.mocked(playSound).mockClear();
  vi.unstubAllGlobals();
});

type SoundProps = {
  operation: PipePuzzleOperation | null;
  progress: GameProgress;
};

function listPlayedSounds() {
  return vi
    .mocked(playSound)
    .mock.calls.map(([sound]) => sound.url.match(/([\w-]+)\.flac/)?.[1]);
}

describe("usePipePuzzleSoundEffects", () => {
  let rerender: (props: SoundProps) => void;
  let skipClearSound: () => void;

  function renderSoundEffects(reduced: boolean) {
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({ matches: reduced }) as MediaQueryList),
    );
    const rendered = renderHook(
      ({ operation, progress }: SoundProps) =>
        usePipePuzzleSoundEffects(operation, progress),
      { initialProps: { operation: null, progress: "playing" } as SoundProps },
    );
    rerender = rendered.rerender;
    skipClearSound = rendered.result.current.skipClearSound;
  }

  const lastTurn: SoundProps = {
    operation: { id: 1, kind: "turned", cellIndex: 4 },
    progress: "clearing",
  };

  describe("動きを減らさない設定の場合", () => {
    beforeEach(() => {
      renderSoundEffects(false);
    });

    const operationCases = [
      ["回す", "turned", "pipe-turned"],
      ["固定する", "locked", "pipe-locked"],
      ["固定を外す", "unlocked", "pipe-unlocked"],
      ["固定したパイプを回そうとする", "blocked", "pipe-blocked"],
    ] as const;

    test.each(operationCases)(
      "%sと、その音を鳴らすこと",
      (_, kind, expected) => {
        rerender({
          operation: { id: 1, kind, cellIndex: 4 },
          progress: "playing",
        });

        const sounds = listPlayedSounds();

        expect(sounds).toEqual([expected]);
      },
    );

    describe("最後のパイプを回した場合", () => {
      const waterDrops = Array.from({ length: 4 }, () => "water-drop");

      beforeEach(() => {
        vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
        rerender(lastTurn);
      });

      afterEach(() => {
        vi.useRealTimers();
      });

      test("回し終えてから水が流れる間に水滴を並べ、届いたときに和音を鳴らすこと", () => {
        vi.advanceTimersByTime(PIPE_TURN_MS - 1);
        const whileTurning = listPlayedSounds();
        vi.advanceTimersByTime(WATER_FLOW_MS);
        const whileFlowing = listPlayedSounds();
        vi.advanceTimersByTime(1);

        const atEnd = listPlayedSounds();

        expect(whileTurning).toEqual(["pipe-turned"]);
        expect(whileFlowing).toEqual(["pipe-turned", ...waterDrops]);
        expect(atEnd).toEqual([...whileFlowing, "clear-chord"]);
      });

      test("演出を飛ばすと、残りの水滴を鳴らさず、すぐ和音を1回だけ鳴らすこと", () => {
        vi.advanceTimersByTime(PIPE_TURN_MS);
        skipClearSound();
        const atSkip = listPlayedSounds();
        skipClearSound();
        vi.runAllTimers();

        const afterSkip = listPlayedSounds();

        expect(atSkip).toEqual(["pipe-turned", "water-drop", "clear-chord"]);
        expect(afterSkip).toEqual(atSkip);
      });
    });
  });

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      renderSoundEffects(true);
    });

    test("最後のパイプを回すと、回す音と和音だけを、待たずに鳴らすこと", () => {
      rerender(lastTurn);

      const sounds = listPlayedSounds();

      expect(sounds).toEqual(["pipe-turned", "clear-chord"]);
    });
  });
});

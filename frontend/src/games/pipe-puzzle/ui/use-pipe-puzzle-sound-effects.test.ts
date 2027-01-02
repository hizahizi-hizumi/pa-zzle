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
  return vi.mocked(playSound).mock.calls.map(([sound, options]) => ({
    name: sound.url.match(/([\w-]+)\.flac/)?.[1],
    delayMs: options?.delayMs ?? 0,
  }));
}

describe("usePipePuzzleSoundEffects", () => {
  let rerender: (props: SoundProps) => void;

  function renderSoundEffects(reduced: boolean) {
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({ matches: reduced }) as MediaQueryList),
    );
    ({ rerender } = renderHook<void, SoundProps>(
      ({ operation, progress }) =>
        usePipePuzzleSoundEffects(operation, progress),
      { initialProps: { operation: null, progress: "playing" } },
    ));
  }

  const operationCases = [
    ["回す", "turned", "pipe-turned"],
    ["固定する", "locked", "pipe-locked"],
    ["固定を外す", "unlocked", "pipe-unlocked"],
    ["固定したパイプを回そうとする", "blocked", "pipe-blocked"],
  ] as const;

  test.each(operationCases)("%sと、その音を鳴らすこと", (_, kind, expected) => {
    renderSoundEffects(false);
    rerender({ operation: { id: 1, kind, cellIndex: 4 }, progress: "playing" });

    const sounds = listPlayedSounds();

    expect(sounds).toEqual([{ name: expected, delayMs: 0 }]);
  });

  describe("最後のパイプを回した場合", () => {
    const lastTurn: SoundProps = {
      operation: { id: 1, kind: "turned", cellIndex: 4 },
      progress: "clearing",
    };
    const flowEndMs = PIPE_TURN_MS + WATER_FLOW_MS;

    test("回す音の後、水が流れる間に水滴を並べ、届いたときに和音を鳴らすこと", () => {
      renderSoundEffects(false);
      rerender(lastTurn);

      const sounds = listPlayedSounds();

      expect(sounds.map(({ name }) => name)).toEqual([
        "pipe-turned",
        "water-drop",
        "water-drop",
        "water-drop",
        "water-drop",
        "clear-chord",
      ]);
      expect(sounds[1]?.delayMs).toBe(PIPE_TURN_MS);
      expect(sounds.at(-1)?.delayMs).toBe(flowEndMs);
    });

    test("動きを減らす設定では、回す音と和音だけを、待たずに鳴らすこと", () => {
      renderSoundEffects(true);
      rerender(lastTurn);

      const sounds = listPlayedSounds();

      expect(sounds).toEqual([
        { name: "pipe-turned", delayMs: 0 },
        { name: "clear-chord", delayMs: 0 },
      ]);
    });
  });
});

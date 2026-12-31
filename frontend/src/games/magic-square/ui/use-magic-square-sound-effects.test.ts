import { renderHook } from "@testing-library/react";

import type { MagicSquareOperation } from "@/games/magic-square/play/use-magic-square-play";
import { useMagicSquareSoundEffects } from "@/games/magic-square/ui/use-magic-square-sound-effects";
import type { GameProgress } from "@/games/play";
import { CLEAR_LEAD_MS } from "@/games/play-motion";
import { playSound } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/audio/sound-effects")>()),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
}));

function readSoundName(url: string): string {
  return url.split("/").at(-1) ?? "";
}

describe("useMagicSquareSoundEffects", () => {
  const operation: MagicSquareOperation = {
    id: 1,
    type: "placed",
    cellIndex: 5,
    value: 3,
  };
  let rerender: (progress: GameProgress) => void;

  beforeEach(() => {
    vi.mocked(playSound).mockClear();
    ({ rerender } = renderHook(
      (progress: GameProgress) =>
        useMagicSquareSoundEffects(operation, progress),
      { initialProps: "playing" as GameProgress },
    ));
  });

  test("完成したら、盤が変わり始めるのに合わせて、結びの音を1回鳴らすこと", () => {
    rerender("clearing");

    const sounds = vi
      .mocked(playSound)
      .mock.calls.map(([{ url }, options]) => [
        readSoundName(url),
        options?.delayMs,
      ]);

    expect(sounds).toEqual([["cleared-finish.flac", CLEAR_LEAD_MS]]);
  });
});

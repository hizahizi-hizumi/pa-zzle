import { renderHook } from "@testing-library/react";

import type { LightsOffOperation } from "@/games/lights-off/play/use-lights-off-play";
import { useLightsOffSoundEffects } from "@/games/lights-off/ui/use-lights-off-sound-effects";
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
  operation: LightsOffOperation | null;
  progress: GameProgress;
};

const placed: LightsOffOperation = { id: 1, cellIndex: 4, marked: true };

function listPlayedSounds(): (string | undefined)[] {
  return vi
    .mocked(playSound)
    .mock.calls.map(([sound]) => sound.url.match(/([\w-]+)\.flac/)?.[1]);
}

function listDelays(): number[] {
  return vi
    .mocked(playSound)
    .mock.calls.map(([, options]) => options?.delayMs ?? 0);
}

describe("useLightsOffSoundEffects", () => {
  let rerender: (props: SoundProps) => void;

  function renderSoundEffects(reduced: boolean) {
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({ matches: reduced }) as MediaQueryList),
    );
    ({ rerender } = renderHook<void, SoundProps>(
      ({ operation, progress }) =>
        useLightsOffSoundEffects(operation, progress),
      { initialProps: { operation: null, progress: "playing" } },
    ));
  }

  describe("動かす設定の場合", () => {
    beforeEach(() => {
      renderSoundEffects(false);
    });

    const operationCases = [
      ["印が付くと、スイッチを押し込む音", true, "mark-placed"],
      ["印が消えると、スイッチが戻る音", false, "mark-removed"],
    ] as const;

    test.each(operationCases)("%sを鳴らすこと", (_, marked, expected) => {
      rerender({ operation: { ...placed, marked }, progress: "playing" });

      const sounds = listPlayedSounds();

      expect(sounds).toEqual([expected]);
    });

    test("盤面を戻して知らせる操作が無くなっても、鳴らさないこと", () => {
      rerender({ operation: placed, progress: "playing" });
      vi.mocked(playSound).mockClear();
      rerender({ operation: null, progress: "playing" });

      const sounds = listPlayedSounds();

      expect(sounds).toEqual([]);
    });

    test("最後の明かりを消すと、押した音の後、間を空けて、月明かりの音と和音を順に鳴らすこと", () => {
      rerender({ operation: placed, progress: "clearing" });

      const sounds = listPlayedSounds();
      const [pressDelay = 0, moonlightDelay = 0, chordDelay = 0] = listDelays();

      expect(sounds).toEqual([
        "mark-placed",
        "moonlight-rising",
        "clear-chord",
      ]);
      expect(pressDelay).toBe(0);
      expect(moonlightDelay).toBeGreaterThan(200);
      expect(chordDelay).toBeGreaterThan(moonlightDelay);
    });
  });

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      renderSoundEffects(true);
    });

    test("最後の明かりを消すと、押した音と和音だけを、すぐ鳴らすこと", () => {
      rerender({ operation: placed, progress: "clearing" });

      const sounds = listPlayedSounds();
      const delays = listDelays();

      expect(sounds).toEqual(["mark-placed", "clear-chord"]);
      expect(delays).toEqual([0, 0]);
    });
  });
});

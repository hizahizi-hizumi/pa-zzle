import { renderHook } from "@testing-library/react";

import type { NumberPyramidOperation } from "@/games/number-pyramid/play/use-number-pyramid-play";
import { useNumberPyramidSoundEffects } from "@/games/number-pyramid/ui/use-number-pyramid-sound-effects";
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
  operation: NumberPyramidOperation | null;
  progress: GameProgress;
};

function listPlayedSounds(): (string | undefined)[] {
  return vi
    .mocked(playSound)
    .mock.calls.map(([sound]) => sound.url.match(/([\w-]+)\.flac/)?.[1]);
}

describe("useNumberPyramidSoundEffects", () => {
  function operate(
    operation: Omit<NumberPyramidOperation, "id">,
    {
      progress = "playing",
      reduced = false,
    }: Partial<Pick<SoundProps, "progress"> & { reduced: boolean }> = {},
  ) {
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({ matches: reduced }) as MediaQueryList),
    );
    const { rerender } = renderHook<void, SoundProps>(
      (props) =>
        useNumberPyramidSoundEffects(props.operation, props.progress, 4),
      { initialProps: { operation: null, progress: "playing" } },
    );
    rerender({ operation: { id: 1, ...operation }, progress });
  }

  const operationCases = [
    ["数を入れる", { type: "entered", fillsSums: false }, ["placed"]],
    ["続きの桁を入れる", { type: "continued", fillsSums: false }, ["placed"]],
    [
      "メモを書く",
      { type: "memo-written", fillsSums: false },
      ["memo-written"],
    ],
    ["メモを消す", { type: "memo-erased", fillsSums: false }, ["memo-erased"]],
    ["消すボタンで消す", { type: "erased", fillsSums: false }, []],
    [
      "足し算で残りが埋まる",
      { type: "entered", fillsSums: true },
      ["placed", "cleared-row"],
    ],
  ] as const;

  test.each(operationCases)(
    "%sと、対応する音を鳴らすこと",
    (_, operation, expected) => {
      operate(operation);

      const sounds = listPlayedSounds();

      expect(sounds).toEqual(expected);
    },
  );

  test("クリアでは、段の音を下から順に高くして鳴らし、最後に仕上げの音を鳴らすこと", () => {
    operate({ type: "entered", fillsSums: false }, { progress: "clearing" });

    const sounds = listPlayedSounds();
    const rowRates = vi
      .mocked(playSound)
      .mock.calls.slice(1, -1)
      .map(([, options]) => options?.playbackRate ?? 1);

    expect(sounds).toEqual([
      "placed",
      "cleared-row",
      "cleared-row",
      "cleared-row",
      "cleared-finish",
    ]);
    expect(rowRates).toEqual(rowRates.toSorted((left, right) => left - right));
  });

  test("動きを減らす設定のクリアでは、仕上げの音だけを鳴らすこと", () => {
    operate(
      { type: "entered", fillsSums: true },
      { progress: "clearing", reduced: true },
    );

    const sounds = listPlayedSounds();

    expect(sounds).toEqual(["placed", "cleared-finish"]);
  });
});

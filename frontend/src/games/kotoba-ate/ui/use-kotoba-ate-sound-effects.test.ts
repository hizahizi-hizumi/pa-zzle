import { cleanup, renderHook } from "@testing-library/react";
import type { KotobaAteOperation } from "@/games/kotoba-ate/play/kotoba-ate-play-state";
import { useKotobaAteSoundEffects } from "@/games/kotoba-ate/ui/use-kotoba-ate-sound-effects";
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
  operation: KotobaAteOperation | null;
  progress: GameProgress;
};

const submitted: KotobaAteOperation = {
  id: 1,
  type: "submitted",
  marks: ["absent", "elsewhere", "exact"],
  exhausts: false,
};
const rejected: KotobaAteOperation = {
  id: 1,
  type: "rejected",
  reason: "repeated",
  changesNotice: true,
};
const rejectedAgain: KotobaAteOperation = {
  ...rejected,
  id: 2,
  changesNotice: false,
};

function readSoundName({ url }: SoundEffect): string | undefined {
  return url.match(/([\w-]+)\.flac/)?.[1];
}

function listPlayedSounds() {
  return vi.mocked(playSound).mock.calls.map(([sound, options]) => ({
    name: readSoundName(sound),
    delayMs: options?.delayMs ?? 0,
  }));
}

describe("useKotobaAteSoundEffects", () => {
  let rerender: (props: SoundProps) => void;

  function renderSoundEffects(reduced: boolean): void {
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({ matches: reduced }) as MediaQueryList),
    );
    ({ rerender } = renderHook<void, SoundProps>(
      ({ operation, progress }) =>
        useKotobaAteSoundEffects(operation, progress),
      { initialProps: { operation: null, progress: "playing" } },
    ));
  }

  beforeEach(() => {
    vi.mocked(playSound).mockClear();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  describe("動かす設定の場合", () => {
    beforeEach(() => {
      renderSoundEffects(false);
    });

    test.each<[string, KotobaAteOperation, string]>([
      [
        "文字を入れた",
        { id: 1, type: "typed", passedIndexes: [] },
        "kana-typed-2",
      ],
      [
        "次の文字を入れた",
        { id: 2, type: "typed", passedIndexes: [] },
        "kana-typed-1",
      ],
      [
        "文字を変えた",
        { id: 1, type: "changed", passedIndexes: [] },
        "kana-changed",
      ],
      ["外れた言葉を決定した", submitted, "revealed-exact"],
      [
        "外れた言葉で回数を使い切った",
        { ...submitted, exhausts: true },
        "exhausted",
      ],
      ["決定を断った", rejected, "rejected"],
      ["同じ理由でまた断った", rejectedAgain, "rejected"],
    ])("%s知らせを受けると、その音を鳴らすこと", (_, operation, expected) => {
      rerender({ operation, progress: "playing" });
      const names = listPlayedSounds().map(({ name }) => name);

      expect(names).toEqual([expected]);
    });

    test("答えを決定すると、返事の音を鳴らさず、クリアの音に任せること", () => {
      rerender({
        operation: { ...submitted, marks: ["exact", "exact", "exact"] },
        progress: "playing",
      });
      const sounds = listPlayedSounds();

      expect(sounds).toEqual([]);
    });

    test("クリアすると、盤が変わり始めるのに合わせて、和音を1回鳴らすこと", () => {
      rerender({ operation: null, progress: "clearing" });
      const sounds = listPlayedSounds();

      expect(sounds).toEqual([
        { name: "cleared-chord", delayMs: CLEAR_LEAD_MS },
      ]);
    });
  });

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      renderSoundEffects(true);
    });

    test.each<[string, KotobaAteOperation, readonly string[]]>([
      ["場所も合う文字のある決定の", submitted, ["revealed-exact"]],
      [
        "どの文字も入っていない決定の",
        { ...submitted, marks: ["absent", "absent"] },
        ["revealed-absent"],
      ],
      ["使い切った決定の", { ...submitted, exhausts: true }, ["exhausted"]],
      ["文の出る断りの", rejected, ["rejected"]],
      ["画面の変わらない断りの", rejectedAgain, []],
    ])("%s知らせには、合う音だけを鳴らすこと", (_, operation, expected) => {
      rerender({ operation, progress: "playing" });
      const names = listPlayedSounds().map(({ name }) => name);

      expect(names).toEqual(expected);
    });

    test("答えを決定してクリアすると、和音だけを待たずに鳴らすこと", () => {
      rerender({
        operation: { ...submitted, marks: ["exact", "exact", "exact"] },
        progress: "clearing",
      });
      const sounds = listPlayedSounds();

      expect(sounds).toEqual([{ name: "cleared-chord", delayMs: 0 }]);
    });
  });
});

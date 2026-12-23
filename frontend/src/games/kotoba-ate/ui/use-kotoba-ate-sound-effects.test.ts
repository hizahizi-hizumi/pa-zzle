import { cleanup, renderHook } from "@testing-library/react";
import type { KotobaAteOperation } from "@/games/kotoba-ate/play/kotoba-ate-play-state";
import {
  getRevealShownMs,
  REVEAL_SETTLED_MS,
} from "@/games/kotoba-ate/ui/board/board-timing";
import { useKotobaAteSoundEffects } from "@/games/kotoba-ate/ui/use-kotoba-ate-sound-effects";
import type { GameProgress } from "@/games/play";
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
  reason: "unknown",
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
    playbackRate: options?.playbackRate ?? 1,
  }));
}

function listPlayedLayers() {
  return vi
    .mocked(playLayeredSound)
    .mock.calls.flatMap(([layers]) =>
      layers.map(({ sound, offsetMs }) => [readSoundName(sound), offsetMs]),
    );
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
    vi.mocked(playLayeredSound).mockClear();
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
      ["文字を入れた", { id: 1, type: "typed" }, "kana-typed-2"],
      ["次の文字を入れた", { id: 2, type: "typed" }, "kana-typed-1"],
      ["文字を変えた", { id: 1, type: "changed" }, "kana-changed"],
      ["決定を断った", rejected, "rejected"],
      ["同じ理由でまた断った", rejectedAgain, "rejected"],
    ])("%s知らせを受けると、その音を鳴らすこと", (_, operation, expected) => {
      rerender({ operation, progress: "playing" });
      const names = listPlayedSounds().map(({ name }) => name);

      expect(names).toEqual([expected]);
    });

    test("決定した言葉の音を、文字の結果が見えるのに合わせて鳴らすこと", () => {
      rerender({ operation: submitted, progress: "playing" });
      const layers = listPlayedLayers();

      expect(layers).toEqual([
        ["revealed-absent", getRevealShownMs(0)],
        ["revealed-elsewhere", getRevealShownMs(1)],
        ["revealed-exact", getRevealShownMs(2)],
      ]);
    });

    test("使い切ると、最後の言葉がめくれた後に使い切りの音を足すこと", () => {
      rerender({
        operation: { ...submitted, exhausts: true },
        progress: "playing",
      });
      const lastLayer = listPlayedLayers().at(-1);

      expect(lastLayer).toEqual(["exhausted", REVEAL_SETTLED_MS]);
    });

    test("クリアすると、最後の言葉がめくれてから段の音を上げ、和音で閉じること", () => {
      rerender({ operation: null, progress: "clearing" });
      const sounds = listPlayedSounds();
      const steps = sounds.slice(0, -1);
      const stepNames = new Set(steps.map(({ name }) => name));
      const rates = steps.map(({ playbackRate }) => playbackRate);

      expect(stepNames).toEqual(new Set(["cleared-step"]));
      expect(rates).toEqual(rates.toSorted((left, right) => left - right));
      expect(steps[0]!.delayMs).toBeGreaterThan(REVEAL_SETTLED_MS);
      expect(sounds.at(-1)!.name).toBe("cleared-chord");
      expect(sounds.at(-1)!.delayMs).toBeGreaterThan(steps.at(-1)!.delayMs);
    });
  });

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      renderSoundEffects(true);
    });

    test.each<[string, KotobaAteOperation, readonly string[]]>([
      ["決定した", submitted, ["revealed-absent"]],
      ["使い切った", { ...submitted, exhausts: true }, ["exhausted"]],
      ["知らせの出る断り", rejected, ["rejected"]],
      ["画面の変わらない断り", rejectedAgain, []],
    ])("%s知らせに合う音だけを鳴らすこと", (_, operation, expected) => {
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

      expect(sounds).toEqual([
        { name: "cleared-chord", delayMs: 0, playbackRate: 1 },
      ]);
    });
  });
});

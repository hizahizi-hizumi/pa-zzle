import { renderHook } from "@testing-library/react";
import type { GameProgress } from "@/games/play";
import type { WadoKaichinOperation } from "@/games/wado-kaichin/play/use-wado-kaichin-play";
import { BANDS_START_MS } from "@/games/wado-kaichin/ui/board/coin-motion";
import { useWadoKaichinSoundEffects } from "@/games/wado-kaichin/ui/use-wado-kaichin-sound-effects";
import { playSound } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({
  defineSoundEffect: (url: string) => ({ url }),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
  REPEATED_SOUND_VARIATION: { pitchCents: 30, volumeRatio: 0.12 },
}));

type SoundProps = {
  operation: WadoKaichinOperation | null;
  progress: GameProgress;
};

function listPlayedSounds() {
  return vi.mocked(playSound).mock.calls.map(([sound, options]) => ({
    name: sound.url.match(/([\w-]+)\.flac/)?.[1],
    delayMs: options?.delayMs ?? 0,
  }));
}

describe("useWadoKaichinSoundEffects", () => {
  let rerender: (props: SoundProps) => void;

  function renderSoundEffects({
    operation = null,
    reduced = false,
  }: {
    operation?: WadoKaichinOperation | null;
    reduced?: boolean;
  }): void {
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({ matches: reduced })),
    );
    ({ rerender } = renderHook(
      (props: SoundProps) =>
        useWadoKaichinSoundEffects(props.operation, props.progress),
      { initialProps: { operation, progress: "playing" } as SoundProps },
    ));
  }

  afterEach(() => {
    vi.mocked(playSound).mockClear();
    vi.unstubAllGlobals();
  });

  describe("動きを減らさない設定の場合", () => {
    beforeEach(() => renderSoundEffects({}));

    test.each([0, 1, 2, 3])(
      "熟語が%iつできると、漢字が収まる音に、できた数だけ響きを重ねること",
      (madeWordCount) => {
        rerender({ operation: { id: 0, madeWordCount }, progress: "playing" });

        const names = listPlayedSounds().map(({ name }) => name);

        expect(names).toEqual([
          "kanji-settled",
          ...Array.from({ length: madeWordCount }, () => "word-made"),
        ]);
      },
    );

    test("クリアすると、響きは重ねずに、帯が伸び始めるのに合わせて和音を鳴らすこと", () => {
      rerender({
        operation: { id: 0, madeWordCount: 4 },
        progress: "clearing",
      });

      const sounds = listPlayedSounds();

      expect(sounds).toEqual([
        { name: "kanji-settled", delayMs: 0 },
        { name: "cleared", delayMs: BANDS_START_MS },
      ]);
    });
  });

  describe("開き直したプレイの場合", () => {
    test("読み戻した操作では鳴らさないこと", () => {
      renderSoundEffects({ operation: { id: 3, madeWordCount: 1 } });

      const sounds = listPlayedSounds();

      expect(sounds).toEqual([]);
    });
  });

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => renderSoundEffects({ reduced: true }));

    test("クリアすると、完成した硬貨を見せるのと同時に和音を鳴らすこと", () => {
      rerender({
        operation: { id: 0, madeWordCount: 4 },
        progress: "clearing",
      });

      const sounds = listPlayedSounds();

      expect(sounds).toEqual([
        { name: "kanji-settled", delayMs: 0 },
        { name: "cleared", delayMs: 0 },
      ]);
    });
  });
});

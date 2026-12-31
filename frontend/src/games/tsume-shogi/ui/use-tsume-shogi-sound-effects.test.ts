import { cleanup, renderHook } from "@testing-library/react";

import type { TsumeShogiOperation } from "@/games/tsume-shogi/play/tsume-shogi-operation";
import type { TsumeShogiMove } from "@/games/tsume-shogi/puzzle/moves";
import { getTsumeShogiLandingMs } from "@/games/tsume-shogi/ui/board/piece-move-timing";
import { useTsumeShogiSoundEffects } from "@/games/tsume-shogi/ui/use-tsume-shogi-sound-effects";
import { cancelPendingSounds, playSound } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({
  cancelPendingSounds: vi.fn(),
  defineSoundEffect: (url: string) => ({ url }),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
  REPEATED_SOUND_VARIATION: {},
}));

const kingMove: TsumeShogiMove = {
  kind: "board",
  from: { file: 5, rank: 1 },
  to: { file: 4, rank: 1 },
  promote: false,
};

function renderSoundEffects(reducedMotion = false) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches: reducedMotion })),
  );
  return renderHook(
    (operation: TsumeShogiOperation | null) =>
      useTsumeShogiSoundEffects(operation, "playing", kingMove),
    { initialProps: null as TsumeShogiOperation | null },
  );
}

afterEach(() => {
  cleanup();
  vi.mocked(cancelPendingSounds).mockClear();
  vi.mocked(playSound).mockClear();
  vi.unstubAllGlobals();
});

describe("useTsumeShogiSoundEffects", () => {
  const replyCases = [
    ["応手", "replied"],
    ["誤王手から逃れる応手", "refuted"],
  ] as const;

  describe.each(replyCases)("%sの場合", (_, type) => {
    test("駒が着く時刻に合わせて音を鳴らすこと", () => {
      const { rerender } = renderSoundEffects();

      rerender({ id: 1, type });

      const delays = vi
        .mocked(playSound)
        .mock.calls.map(([, options]) => options?.delayMs);
      expect(delays).toEqual([getTsumeShogiLandingMs(kingMove)]);
    });

    test("動きを減らす設定では、待たずに音を鳴らすこと", () => {
      const { rerender } = renderSoundEffects(true);

      rerender({ id: 1, type });

      const delays = vi
        .mocked(playSound)
        .mock.calls.map(([, options]) => options?.delayMs);
      expect(delays).toEqual([0]);
    });
  });

  describe("応手の音を待っている間の場合", () => {
    let hook: ReturnType<typeof renderSoundEffects>;

    beforeEach(() => {
      hook = renderSoundEffects();
      hook.rerender({ id: 1, type: "replied" });
    });

    test("盤を戻すと、待っている音を取りやめること", () => {
      hook.rerender(null);

      expect(cancelPendingSounds).toHaveBeenCalledOnce();
    });

    test("盤を離れると、待っている音を取りやめること", () => {
      hook.unmount();

      expect(cancelPendingSounds).toHaveBeenCalledOnce();
    });

    test("次の手を指しても、待っている音を取りやめないこと", () => {
      hook.rerender({ id: 2, type: "moved" });

      expect(cancelPendingSounds).not.toHaveBeenCalled();
    });
  });
});

import { renderHook } from "@testing-library/react";
import { useResultRewardSound } from "@/app/game-integration/result-reward-sound";
import { getGameResultSound } from "@/app/game-result-sound";
import type { GameProgress } from "@/games/play";
import { holdBackgroundMusicStart } from "@/lib/audio/background-music";
import { playSound } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({
  cancelPendingSounds: vi.fn(),
  defineSoundEffect: (url: string) => ({ url }),
  playSound: vi.fn(() => 1200),
  prepareSoundEffects: vi.fn(),
}));

vi.mock("@/lib/audio/background-music", () => ({
  holdBackgroundMusicStart: vi.fn(),
}));

type RewardSoundProps = {
  progress: GameProgress;
  score: number | null;
};

function renderRewardSound(initialProps: RewardSoundProps) {
  return renderHook(
    ({ progress, score }: RewardSoundProps) =>
      useResultRewardSound(progress, score),
    { initialProps, reactStrictMode: true },
  );
}

afterEach(() => {
  vi.mocked(playSound).mockClear();
  vi.mocked(holdBackgroundMusicStart).mockClear();
});

describe("useResultRewardSound", () => {
  describe("完成演出を終えて結果を受け取った場合", () => {
    const score = 95;
    let rerender: (props: RewardSoundProps) => void;

    beforeEach(() => {
      ({ rerender } = renderRewardSound({ progress: "clearing", score }));
    });

    test("評価点の段階の報酬の音を一度だけ鳴らすこと", () => {
      rerender({ progress: "result", score });
      rerender({ progress: "result", score });

      expect(playSound).toHaveBeenCalledOnce();
      expect(playSound).toHaveBeenCalledWith(getGameResultSound("great"));
    });

    test("報酬の音が鳴り終わってから、少し間を置くまで BGM を流し始めないこと", () => {
      rerender({ progress: "result", score });

      expect(holdBackgroundMusicStart).toHaveBeenCalledExactlyOnceWith(1500);
    });
  });

  describe("画面を出した時点で結果を見せている場合", () => {
    let rerender: (props: RewardSoundProps) => void;

    beforeEach(() => {
      ({ rerender } = renderRewardSound({ progress: "result", score: 100 }));
    });

    test("鳴らさず、BGM も待たせないこと", () => {
      rerender({ progress: "result", score: 100 });

      expect(playSound).not.toHaveBeenCalled();
      expect(holdBackgroundMusicStart).not.toHaveBeenCalled();
    });
  });

  describe("盤面を完成させて完成演出を始めた場合", () => {
    let rerender: (props: RewardSoundProps) => void;

    beforeEach(() => {
      ({ rerender } = renderRewardSound({ progress: "playing", score: null }));
    });

    test("まだ鳴らさないこと", () => {
      rerender({ progress: "clearing", score: 100 });

      expect(playSound).not.toHaveBeenCalled();
    });
  });
});

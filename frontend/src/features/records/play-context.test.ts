import { getClientId } from "@/features/records/client-id";
import { capturePlayContext } from "@/features/records/play-context";
import { enterPlay } from "@/features/records/play-presence-storage";

vi.mock("@/lib/internal-diagnostics", () => ({
  internalDiagnosticsAvailable: false,
  buildRevision: "abcdef1",
}));

const play = { gameId: "test-game", startedAt: 1_000 };

describe("capturePlayContext", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  describe("離れていた時間を数えているプレイの場合", () => {
    beforeEach(() => {
      const now = vi.spyOn(Date, "now").mockReturnValue(3_000);
      const leavePlay = enterPlay(play);
      leavePlay();
      now.mockRestore();
    });

    test("端末を見分ける番号、アプリの版、終えた時点までの時間を返すこと", () => {
      const context = capturePlayContext(play, 7_000);

      expect(context).toEqual({
        clientId: getClientId(),
        appRevision: "abcdef1",
        awayMs: 4_000,
        howToPlayMs: 0,
      });
    });
  });

  describe("数えた値が無いプレイの場合", () => {
    test("時間を 0 ではなく値なしで返すこと", () => {
      const context = capturePlayContext(play, 7_000);

      expect(context).toMatchObject({ awayMs: null, howToPlayMs: null });
    });
  });
});

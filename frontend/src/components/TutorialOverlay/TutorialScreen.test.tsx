import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import {
  type TutorialBoardIntro,
  TutorialScreen,
} from "@/components/TutorialOverlay/TutorialScreen";
import { Dialog, DialogContent } from "@/components/ui/dialog";

const intro = {
  purpose: "テスト用のパズルです",
  goalCaption: "この形がゴールです",
  startCaption: "最初はこの形です",
};

/** 名前を上部へ戻し始めてから、ルールと一言を出し始めるまでの間。 */
const revealAfterNameDelayMs = 350;

/** 名前を上部へ戻し終え、ルールと一言を出し終えるまでに十分な間。 */
const introFinishEnoughMs = 1000;

afterEach(() => {
  cleanup();
  delete (HTMLElement.prototype as { animate?: Element["animate"] }).animate;
  vi.useRealTimers();
});

function installAnimate(): void {
  Object.defineProperty(HTMLElement.prototype, "animate", {
    configurable: true,
    value: vi.fn(
      () =>
        ({
          cancel: vi.fn(),
          finished: Promise.resolve(),
        }) as unknown as Animation,
    ),
  });
}

function advanceTime(ms: number): void {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

function pressNext(): void {
  fireEvent.pointerDown(screen.getByRole("button", { name: "次へ" }));
  fireEvent.click(screen.getByRole("button", { name: "次へ" }));
}

describe("TutorialScreen", () => {
  let onIntroEnd: ReturnType<typeof vi.fn<() => void>>;
  // 盤面に渡された導入の場面。
  let boardIntro: TutorialBoardIntro | undefined;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    onIntroEnd = vi.fn<() => void>();
  });

  describe("動きで導入を見せ、名前を真ん中に出したまま始まりの盤面から始める場合", () => {
    const finishMotionCases = [
      [
        "盤面を押す",
        function pressBoard() {
          fireEvent.pointerDown(screen.getByRole("group", { name: "盤面" }));
        },
      ],
      [
        "キーを押す",
        function pressKey() {
          fireEvent.keyDown(screen.getByRole("group", { name: "盤面" }), {
            key: "a",
          });
        },
      ],
    ] as const;

    beforeEach(() => {
      installAnimate();
      render(
        <Dialog open={true}>
          <DialogContent showCloseButton={false} presentation="full-screen">
            <TutorialScreen
              title="テストパズル"
              pictogramSvg="<svg></svg>"
              intro={intro}
              rules={[]}
              message={{ headline: "最初の一言", detail: null }}
              introducing={true}
              completed={false}
              guiding={false}
              finish={{ entry: "play", onReturnToPlay: vi.fn() }}
              renderBoard={function renderBoard(currentIntro) {
                boardIntro = currentIntro;
                return <div role="group" aria-label="盤面" />;
              }}
              initialIntroStage="start"
              onIntroEnd={onIntroEnd}
              onRestart={vi.fn()}
            />
          </DialogContent>
        </Dialog>,
      );
    });

    test("始まりの盤面に始まりの一言を添え、次へを待つこと", () => {
      const startCaption = screen.queryByText(intro.startCaption);
      const nextButton = screen.queryByRole("button", { name: "次へ" });

      expect(startCaption).not.toBeNull();
      expect(boardIntro?.scene).toBe("start");
      expect(nextButton).not.toBeNull();
    });

    test("次へを押すと、名前を上部へ戻し始め、ルールと一言を出し始めてから、出したことを盤面へ伝えること", () => {
      pressNext();
      const shownBeforeReveal = boardIntro?.messageShown;
      advanceTime(revealAfterNameDelayMs - 1);
      const shownJustBeforeReveal = boardIntro?.messageShown;
      advanceTime(1);

      const shown = boardIntro?.messageShown;

      expect(shownBeforeReveal).toBe(false);
      expect(shownJustBeforeReveal).toBe(false);
      expect(shown).toBe(true);
      expect(onIntroEnd).not.toHaveBeenCalled();
    });

    test("次へを押すと、すぐには終えず、名前を上部へ戻し終えてから導入を終えて次へを下げること", () => {
      pressNext();
      const introEndedRightAfter = onIntroEnd.mock.calls.length;
      advanceTime(introFinishEnoughMs);

      const nextButton = screen.queryByRole("button", { name: "次へ" });

      expect(introEndedRightAfter).toBe(0);
      expect(onIntroEnd).toHaveBeenCalledOnce();
      expect(nextButton).toBeNull();
    });

    describe("次へを押して名前を上部へ戻している場合", () => {
      beforeEach(() => {
        pressNext();
      });

      test.each(finishMotionCases)(
        "%sと、待たずに導入を終えること",
        (_, finishMotion) => {
          finishMotion();

          const nextButton = screen.queryByRole("button", { name: "次へ" });

          expect(onIntroEnd).toHaveBeenCalledOnce();
          expect(nextButton).toBeNull();
        },
      );
    });
  });
});

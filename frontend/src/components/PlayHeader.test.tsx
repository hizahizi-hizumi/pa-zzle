import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ComponentProps } from "react";
import { _private as appDecisionSound } from "@/components/app-decision-sound";
import { PlayHeader } from "@/components/PlayHeader";
import { playSound } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({
  defineSoundEffect: (url: string) => ({ url }),
  playSound: vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.mocked(playSound).mockClear();
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

function openPlayMenu(): void {
  fireEvent.pointerDown(screen.getByRole("button", { name: "その他の操作" }), {
    button: 0,
    ctrlKey: false,
  });
}

function createProps(): ComponentProps<typeof PlayHeader> {
  return {
    title: "テストパズル",
    metrics: [
      { type: "count", label: "ミス", count: 2 },
      { type: "elapsed-time", elapsedMs: 65_000 },
    ],
    onRestart: vi.fn(),
    onReplay: vi.fn(),
    onStartNewProblem: vi.fn(),
    onOpenGameHome: vi.fn(),
    onBackToAppHome: vi.fn(),
    onOpenHowToPlay: vi.fn(),
    onOpenSettings: vi.fn(),
    onOpenDiagnostics: vi.fn(),
  };
}

describe("PlayHeader", () => {
  describe("すべての補助操作を渡した場合", () => {
    let props: ComponentProps<typeof PlayHeader>;

    beforeEach(() => {
      props = createProps();
      render(<PlayHeader {...props} />);
    });

    test("ゲーム名と計測値を表示すること", () => {
      const title = screen.getByRole("heading", { name: "テストパズル" });
      const elapsed = screen.getByText("01:05");

      expect(title).toBeTruthy();
      expect(elapsed).toBeTruthy();
    });

    test("戻るボタンでゲームのホームへ移る操作を通知すること", () => {
      fireEvent.click(screen.getByRole("button", { name: "問題選択へ戻る" }));

      expect(props.onOpenGameHome).toHaveBeenCalledOnce();
    });

    test("メニュー項目を補助操作・移動・説明・設定・検証の順に並べること", () => {
      openPlayMenu();

      const itemNames = screen
        .getAllByRole("menuitem")
        .map((item) => item.textContent);

      expect(itemNames).toEqual([
        "盤面を戻す",
        "リセット",
        "別の問題",
        "問題選択",
        "パズル選択",
        "遊び方",
        "設定",
        "検証情報",
      ]);
    });

    const menuCases = [
      ["盤面を戻す", "onRestart"],
      ["リセット", "onReplay"],
      ["別の問題", "onStartNewProblem"],
      ["問題選択", "onOpenGameHome"],
      ["パズル選択", "onBackToAppHome"],
      ["遊び方", "onOpenHowToPlay"],
      ["設定", "onOpenSettings"],
      ["検証情報", "onOpenDiagnostics"],
    ] as const;

    test.each(menuCases)(
      "メニューの %s で対応する操作を通知すること",
      (itemName, callbackName) => {
        openPlayMenu();
        fireEvent.click(screen.getByRole("menuitem", { name: itemName }));

        expect(props[callbackName]).toHaveBeenCalledOnce();
      },
    );

    test("メニューの別の問題でプレイを始める音を鳴らすこと", () => {
      openPlayMenu();
      fireEvent.click(screen.getByRole("menuitem", { name: "別の問題" }));

      expect(playSound).toHaveBeenCalledExactlyOnceWith(
        appDecisionSound.playStartSound,
      );
    });

    const silentMenuItems = [
      "盤面を戻す",
      "リセット",
      "問題選択",
      "パズル選択",
      "遊び方",
      "検証情報",
    ] as const;

    test.each(silentMenuItems)(
      "メニューの %s では音を鳴らさないこと",
      (itemName) => {
        openPlayMenu();
        fireEvent.click(screen.getByRole("menuitem", { name: itemName }));

        expect(playSound).not.toHaveBeenCalled();
      },
    );

    test("戻るボタンでは音を鳴らさないこと", () => {
      fireEvent.click(screen.getByRole("button", { name: "問題選択へ戻る" }));

      expect(playSound).not.toHaveBeenCalled();
    });
  });

  describe("メニューを開いた場合", () => {
    let props: ComponentProps<typeof PlayHeader>;

    beforeEach(() => {
      vi.stubGlobal(
        "ResizeObserver",
        class {
          observe() {}
          unobserve() {}
          disconnect() {}
        },
      );
      props = createProps();
      render(<PlayHeader {...props} />);
      openPlayMenu();
    });

    test("メニューの設定で設定を開く操作を通知すること", () => {
      fireEvent.click(screen.getByRole("menuitem", { name: "設定" }));

      expect(props.onOpenSettings).toHaveBeenCalledOnce();
      expect(props.onBackToAppHome).not.toHaveBeenCalled();
      expect(props.onOpenGameHome).not.toHaveBeenCalled();
      expect(playSound).not.toHaveBeenCalled();
    });
  });

  describe("省略できる補助操作を渡さない場合", () => {
    beforeEach(() => {
      const {
        onRestart: _onRestart,
        onReplay: _onReplay,
        onOpenDiagnostics: _onOpenDiagnostics,
        ...requiredProps
      } = createProps();
      render(<PlayHeader {...requiredProps} />);
    });

    test("移動の操作と遊び方・設定だけをメニューへ並べること", () => {
      openPlayMenu();

      const itemNames = screen
        .getAllByRole("menuitem")
        .map((item) => item.textContent);

      expect(itemNames).toEqual([
        "別の問題",
        "問題選択",
        "パズル選択",
        "遊び方",
        "設定",
      ]);
    });
  });

  describe("問題の条件を計測値に渡した場合", () => {
    beforeEach(() => {
      render(
        <PlayHeader
          {...createProps()}
          metrics={[
            { type: "problem-fact", text: "5手詰" },
            { type: "elapsed-time", elapsedMs: 65_000 },
          ]}
        />,
      );
    });

    test("ゲームが渡した文言をそのまま表示すること", () => {
      const fact = screen.getByText("5手詰");

      expect(fact).toBeTruthy();
    });
  });

  describe("単位の付く回数を計測値に渡した場合", () => {
    beforeEach(() => {
      render(
        <PlayHeader
          {...createProps()}
          metrics={[{ type: "count", label: "あと", count: 2, unit: "本" }]}
        />,
      );
    });

    test("数のすぐ後に単位を付けて表示すること", () => {
      const metric = screen.getByText("あと").parentElement;

      expect(metric?.textContent).toBe("あと2本");
    });
  });

  describe("回数へ目を向けさせる番号を渡した場合", () => {
    const animate = vi.fn<Element["animate"]>();

    function createHeader(attentionId: number | undefined) {
      return (
        <PlayHeader
          {...createProps()}
          metrics={[{ type: "count", label: "あと", count: 0, attentionId }]}
        />
      );
    }

    beforeEach(() => {
      animate.mockClear();
      Element.prototype.animate = animate;
    });

    afterEach(() => {
      Reflect.deleteProperty(Element.prototype, "animate");
    });

    test("番号が変わるたびに、1度だけ動かすこと", () => {
      const { rerender } = render(createHeader(undefined));
      for (const attentionId of [1, 1, 2]) {
        rerender(createHeader(attentionId));
      }

      const animationCount = animate.mock.calls.length;

      expect(animationCount).toBe(2);
    });

    test("開き直したときは、前の番号では動かさないこと", () => {
      render(createHeader(1));

      const animationCount = animate.mock.calls.length;

      expect(animationCount).toBe(0);
    });
  });
});

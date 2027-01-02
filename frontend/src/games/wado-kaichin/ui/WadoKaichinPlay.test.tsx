import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import type { ComponentProps } from "react";
import { WadoKaichinPlay } from "@/games/wado-kaichin/ui/WadoKaichinPlay";

const surroundings = { left: "人", top: "学", right: "命", bottom: "物" };
const onPressKana = vi.fn();
const onTypeRomaji = vi.fn();
const onChangeKanaForm = vi.fn();
const onEraseKana = vi.fn();
const onPlaceKanji = vi.fn();
const onClearAnimationComplete = vi.fn();

function renderPlay(
  overrides: Partial<ComponentProps<typeof WadoKaichinPlay>> = {},
): void {
  render(
    <WadoKaichinPlay
      difficulty="1"
      progress="playing"
      elapsedMs={0}
      result={null}
      recordFeedback={{ kind: "none" }}
      surroundings={surroundings}
      center={null}
      matchedPlaces={[]}
      operation={null}
      draft={{ kana: "", pendingRomaji: "", used: false }}
      candidates={[]}
      onPressKana={onPressKana}
      onTypeRomaji={onTypeRomaji}
      onChangeKanaForm={onChangeKanaForm}
      onEraseKana={onEraseKana}
      onPlaceKanji={onPlaceKanji}
      onReplay={vi.fn()}
      onClearAnimationComplete={onClearAnimationComplete}
      onStartNewProblem={vi.fn()}
      onOpenGameHome={vi.fn()}
      onBackToAppHome={vi.fn()}
      onOpenHowToPlay={vi.fn()}
      renderSettingsDialog={() => null}
      {...overrides}
    />,
  );
}

function getCandidate(name: string): HTMLElement {
  return within(screen.getByRole("group", { name: "候補の漢字" })).getByRole(
    "button",
    { name },
  );
}

function pressKey(name: string): void {
  fireEvent.pointerDown(screen.getByRole("button", { name }), {
    pointerType: "touch",
  });
}

function chooseMenuItem(name: string): void {
  fireEvent.pointerDown(screen.getByRole("button", { name: "その他の操作" }), {
    button: 0,
    ctrlKey: false,
  });
  fireEvent.click(screen.getByRole("menuitem", { name }));
}

function readReading(): string | null {
  return screen.getByRole("status", { name: "読み" }).textContent;
}

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("WadoKaichinPlay", () => {
  describe("始めた場合", () => {
    beforeEach(() => renderPlay());

    test("あ行の字のキーに触れると、その字を読みに足すこと", () => {
      pressKey("う");

      expect(onPressKana).toHaveBeenCalledExactlyOnceWith("う");
    });

    test("行のキーに触れると、読みを変えずに、その行の字のキーへ替えること", () => {
      pressKey("か行");

      const key = screen.getByRole("button", { name: "く" });

      expect(key).toBeTruthy();
      expect(onPressKana).not.toHaveBeenCalled();
    });

    test("わ行では、どの漢字の読みにも入らない「ー」のキーを出さないこと", () => {
      pressKey("わ行");
      const [, kanaKeys] = screen.getByRole("group", {
        name: "文字のキー",
      }).children;
      const names = [...(kanaKeys?.children ?? [])].map(
        (key) => key.textContent,
      );

      expect(names).toEqual(["わ", "を", "ん"]);
    });

    test("英字のキーを打つと、ローマ字として渡すこと", () => {
      fireEvent.keyDown(document.body, { key: "s" });

      expect(onTypeRomaji).toHaveBeenCalledExactlyOnceWith("s");
    });

    test("消せる読みと変えられる字が無い間は、どちらのボタンも押せないこと", () => {
      const buttons = ["゛゜小", "消す"].map((name) =>
        screen.getByRole("button", { name }).getAttribute("aria-disabled"),
      );

      expect(buttons).toEqual(["true", "true"]);
    });
  });

  describe("別の行を選んである場合", () => {
    beforeEach(() => {
      renderPlay();
      pressKey("か行");
    });

    test("リセットすると、始めた直後と同じ「あ」の行に戻すこと", () => {
      chooseMenuItem("リセット");

      const row = screen.getByRole("button", { name: "あ行" });

      expect(row.getAttribute("aria-pressed")).toBe("true");
    });
  });

  describe("読みを打った場合", () => {
    beforeEach(() =>
      renderPlay({
        draft: { kana: "せ", pendingRomaji: "", used: false },
        candidates: ["世", "背", "施", "瀬", "畝", "脊", "是", "勢"],
      }),
    );

    test("候補の漢字を押すと、その漢字を硬貨に入れること", () => {
      fireEvent.click(getCandidate("背"));

      expect(onPlaceKanji).toHaveBeenCalledExactlyOnceWith("背");
    });

    test.each([
      ["消す", onEraseKana],
      ["゛゜小", onChangeKanaForm],
    ])("「%s」を押すと、読みを直すこと", (name, onPress) => {
      fireEvent.click(screen.getByRole("button", { name }));

      expect(onPress).toHaveBeenCalledOnce();
    });

    test("Backspace で読みを消すこと", () => {
      fireEvent.keyDown(document.body, { key: "Backspace" });

      expect(onEraseKana).toHaveBeenCalledOnce();
    });

    test.each(["Enter", "ArrowDown", "ArrowRight"])(
      "%s を打つと、漢字を入れずに、最初の候補へフォーカスを移すこと",
      (key) => {
        fireEvent.keyDown(document.body, { key });
        const focused = document.activeElement;

        expect(focused).toBe(getCandidate("世"));
        expect(onPlaceKanji).not.toHaveBeenCalled();
      },
    );

    describe("画面のキーを指で押した後の場合", () => {
      beforeEach(() => pressKey("あ"));

      test.each(["Enter", "ArrowDown"])(
        "%s を打つと、最初の候補へフォーカスを移すこと",
        (key) => {
          fireEvent.keyDown(document.body, { key });
          const focused = document.activeElement;

          expect(focused).toBe(getCandidate("世"));
        },
      );
    });

    describe("候補にフォーカスがある場合", () => {
      beforeEach(() => getCandidate("世").focus());

      test("Enter を押し続けた分では、漢字を入れないこと", () => {
        const notPrevented = fireEvent.keyDown(getCandidate("世"), {
          key: "Enter",
          repeat: true,
        });

        expect(notPrevented).toBe(false);
      });

      test.each([
        ["ArrowRight", "背"],
        ["ArrowDown", "勢"],
        ["ArrowLeft", "世"],
      ])("%s で、並びどおりの候補へ移ること", (key, expected) => {
        fireEvent.keyDown(getCandidate("世"), { key });
        const focused = document.activeElement;

        expect(focused).toBe(getCandidate(expected));
      });
    });
  });

  describe("読みに当たる漢字が無い場合", () => {
    beforeEach(() =>
      renderPlay({ draft: { kana: "ぬぬ", pendingRomaji: "", used: false } }),
    );

    test("読みの横に、漢字が無いと出すこと", () => {
      const reading = readReading();

      expect(reading).toBe("ぬぬ漢字なし");
    });
  });

  describe("一部だけ熟語になる漢字を入れた場合", () => {
    beforeEach(() => renderPlay({ center: "大", matchedPlaces: ["bottom"] }));

    test("熟語になった所の矢印だけを太くすること", () => {
      const coin = screen.getByRole("img", { name: /熟語は大物$/ });
      const thickArrows = coin.querySelectorAll("[data-matched]");

      expect(thickArrows).toHaveLength(1);
    });
  });

  describe("クリアした場合", () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      renderPlay({
        progress: "clearing",
        center: "生",
        matchedPlaces: ["left", "top", "right", "bottom"],
      });
    });

    test("真ん中の字と4つの漢字を、それぞれ帯でつなぐこと", () => {
      const coin = screen.getByRole("img", { name: /熟語は/ });
      const bands = coin.querySelectorAll("[data-band]");

      expect(bands).toHaveLength(4);
    });

    test("そろった硬貨を見せてから、演出の終わりを知らせること", () => {
      const callsBeforeHold = onClearAnimationComplete.mock.calls.length;
      act(() => {
        vi.runAllTimers();
      });

      expect(callsBeforeHold).toBe(0);
      expect(onClearAnimationComplete).toHaveBeenCalledOnce();
    });
  });
});

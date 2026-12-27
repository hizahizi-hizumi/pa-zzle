import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { type ComponentProps, type ReactNode, useState } from "react";
import { HowToPlayOverlay } from "@/components/HowToPlayOverlay";
import { useHowToPlayExampleSelection } from "@/components/how-to-play-example-selection";
import { samplePictogram } from "@/testing/sample-pictogram";

afterEach(cleanup);

const groundDesign = {
  groundColor: "#88bbc9",
  lineColor: "#1b5060",
  ownColor: "#1b5060",
};

function SelectableExample() {
  const [selected, setSelected] = useState(false);
  useHowToPlayExampleSelection(selected, () => setSelected(false));
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={() => setSelected(true)}
    >
      島
    </button>
  );
}

function pressEscape(): void {
  fireEvent.keyDown(document.activeElement ?? document.body, {
    key: "Escape",
  });
}

function getDialog(): HTMLElement {
  return screen.getByRole("dialog", { name: "橋の遊び方" });
}

function readTabs(): (string | null)[][] {
  return within(getDialog())
    .getAllByRole("tab")
    .map((tab) => [tab.textContent, tab.getAttribute("aria-selected")]);
}

type OverlayProps = ComponentProps<typeof HowToPlayOverlay>;

const overlayProps = {
  open: true,
  game: { name: "橋", pictogram: samplePictogram },
  groundDesign,
  description: "島を/橋で/つなぐ/パズルです。",
  goal: <span role="img" aria-label="ゴールの盤面" />,
  rules: <SelectableExample />,
  operations: null,
  scoring: null,
} as const satisfies Omit<OverlayProps, "onClose">;

describe("HowToPlayOverlay", () => {
  describe("開いた場合", () => {
    let onClose: ReturnType<typeof vi.fn<() => void>>;

    beforeEach(() => {
      onClose = vi.fn<() => void>();
      render(<HowToPlayOverlay {...overlayProps} onClose={onClose} />);
    });

    function getExample(): HTMLElement {
      return within(getDialog()).getByRole("button", { name: "島" });
    }

    test("閉じるボタンではなく見出しにフォーカスを置き、Tab で最初に閉じるボタンへ進めること", () => {
      const focused = document.activeElement;
      const heading = within(getDialog()).getByRole("heading", {
        name: "橋の遊び方",
      });
      const [firstTabbable] = getDialog().querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
      );
      const firstTabbableLabel = firstTabbable?.getAttribute("aria-label");

      expect(focused).toBe(heading);
      expect(firstTabbableLabel).toBe("閉じる");
    });

    test("閉じるボタンで層を閉じること", () => {
      fireEvent.click(
        within(getDialog()).getByRole("button", { name: "閉じる" }),
      );

      expect(onClose).toHaveBeenCalledOnce();
    });

    test("ルール・操作・採点のタブを、ルールを開いて置くこと", () => {
      const tabs = readTabs();

      expect(tabs).toEqual([
        ["ルール", "true"],
        ["操作", "false"],
        ["採点", "false"],
      ]);
    });

    test("ゴールの盤面を、1つだけ描くこと", () => {
      const goals = within(getDialog()).getAllByRole("img", {
        name: "ゴールの盤面",
      });

      expect(goals).toHaveLength(1);
    });

    test("チュートリアルを開く操作を渡さないので、チュートリアルのボタンを出さないこと", () => {
      const tutorialButtons = within(getDialog()).queryAllByRole("button", {
        name: /チュートリアル/,
      });

      expect(tutorialButtons).toEqual([]);
    });

    test("上に留めたタブの列に、送って見せる要素が隠れないよう、送る領域の上端に余白を取ること", () => {
      const scroller = within(getDialog())
        .getByRole("tablist")
        .closest(".overflow-y-auto");

      const padding = scroller?.className.split(" ");

      expect(padding).toContain("scroll-pt-11");
    });

    describe("例で物を選んでいる場合", () => {
      beforeEach(() => {
        fireEvent.click(getExample());
      });

      test("Esc で、層を閉じずに例の選びを解くこと", () => {
        pressEscape();

        const result = {
          pressed: getExample().getAttribute("aria-pressed"),
          closed: onClose.mock.calls.length,
        };

        expect(result).toEqual({ pressed: "false", closed: 0 });
      });
    });

    describe("例で物を選んでいない場合", () => {
      test("Esc で層を閉じること", () => {
        pressEscape();

        const closed = onClose.mock.calls.length;

        expect(closed).toBe(1);
      });
    });
  });

  describe("チュートリアルを開く操作を渡した場合", () => {
    let onOpenTutorial: ReturnType<typeof vi.fn<() => void>>;

    beforeEach(() => {
      onOpenTutorial = vi.fn<() => void>();
      render(
        <HowToPlayOverlay
          {...overlayProps}
          onClose={vi.fn()}
          onOpenTutorial={onOpenTutorial}
        />,
      );
    });

    test("チュートリアルのボタンで、チュートリアルを開く操作を通知すること", () => {
      fireEvent.click(
        within(getDialog()).getByRole("button", {
          name: "チュートリアルで遊んで覚える",
        }),
      );

      expect(onOpenTutorial).toHaveBeenCalledOnce();
    });
  });

  describe("採点のタブを開いて閉じた場合", () => {
    let selectedBeforeClose: string | null | undefined;
    let rerender: (ui: ReactNode) => void;

    beforeEach(() => {
      ({ rerender } = render(
        <HowToPlayOverlay {...overlayProps} onClose={vi.fn()} />,
      ));
      fireEvent.mouseDown(
        within(getDialog()).getByRole("tab", { name: "採点" }),
        { button: 0, ctrlKey: false },
      );
      selectedBeforeClose = within(getDialog())
        .getAllByRole("tab")
        .find(
          (tab) => tab.getAttribute("aria-selected") === "true",
        )?.textContent;
      rerender(
        <HowToPlayOverlay {...overlayProps} open={false} onClose={vi.fn()} />,
      );
    });

    test("開き直すと、前に開いていたタブによらず、ルールのタブから始めること", () => {
      rerender(<HowToPlayOverlay {...overlayProps} onClose={vi.fn()} />);

      const tabs = readTabs();

      expect(selectedBeforeClose).toBe("採点");
      expect(tabs).toEqual([
        ["ルール", "true"],
        ["操作", "false"],
        ["採点", "false"],
      ]);
    });
  });
});

describe("広い画面でタブの中身が送る領域より高い場合", () => {
  beforeEach(() => {
    vi.spyOn(Element.prototype, "scrollHeight", "get").mockImplementation(
      function getScrollHeight(this: Element) {
        return this.getAttribute("role") === "tabpanel" ? 1000 : 0;
      },
    );
    vi.spyOn(Element.prototype, "clientHeight", "get").mockImplementation(
      function getClientHeight(this: Element) {
        return this.getAttribute("role") === "tabpanel" ? 600 : 0;
      },
    );
    render(
      <HowToPlayOverlay
        open
        game={{ name: "橋", pictogram: samplePictogram }}
        groundDesign={groundDesign}
        description="島を/橋で/つなぐ/パズルです。"
        goal={<span>ゴール</span>}
        rules={<p>ルール</p>}
        operations={null}
        scoring={null}
        onClose={vi.fn()}
      />,
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  function getRules(): HTMLElement {
    return within(screen.getByRole("dialog")).getByRole("tabpanel", {
      name: "ルール",
    });
  }

  test("下にまだ見えていない中身がある間は、続きがあると知らせ、下端まで送ると知らせをやめること", () => {
    const rules = getRules();
    const before = rules.hasAttribute("data-content-below");
    rules.scrollTop = 400;
    fireEvent.scroll(rules);

    expect({
      before,
      after: rules.hasAttribute("data-content-below"),
    }).toEqual({ before: true, after: false });
  });
});

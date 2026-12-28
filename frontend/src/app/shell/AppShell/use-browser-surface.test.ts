import {
  act,
  cleanup,
  type RenderHookResult,
  renderHook,
  waitFor,
} from "@testing-library/react";

import { useBrowserSurface } from "@/app/shell/AppShell/use-browser-surface";
import { runScreenTransition } from "@/lib/screen-transition";

describe("useBrowserSurface", () => {
  let header: HTMLElement;
  let meta: HTMLMetaElement;
  let hook: RenderHookResult<void, unknown>;

  beforeEach(() => {
    document.documentElement.style.backgroundColor = "rgb(10, 20, 30)";
    document.body.style.backgroundColor = "rgb(40, 50, 60)";
    document.documentElement.style.setProperty("--browser-surface", "initial");
    meta = document.createElement("meta");
    meta.name = "theme-color";
    meta.content = "#123456";
    document.head.append(meta);
    header = document.createElement("header");
    header.dataset.browserSurface = "self";
    header.style.backgroundColor = "rgb(39, 49, 58)";
    document.body.append(header);
    hook = renderHook(useBrowserSurface);
  });

  afterEach(() => {
    cleanup();
    header.remove();
    meta.remove();
    document.documentElement.style.removeProperty("background-color");
    document.documentElement.style.removeProperty("--browser-surface");
    document.documentElement.style.removeProperty("--browser-surface-bottom");
    document.documentElement.classList.remove("dark");
    document.body.style.removeProperty("background-color");
  });

  test("プレイの地へ切り替え、離れたらブランドの地をbodyとテーマ色へ戻すこと", async () => {
    act(() => {
      document.body.insertAdjacentHTML(
        "beforeend",
        '<div data-browser-surface="child"><div style="background-color:rgb(229, 238, 240)"></div></div>',
      );
    });

    await waitFor(() => {
      expect(document.body.style.backgroundColor).toBe("rgb(229, 238, 240)");
      expect(meta.content).toBe("rgb(229, 238, 240)");
      expect(
        document.documentElement.style.getPropertyValue("--browser-surface"),
      ).toBe("rgb(229, 238, 240)");
    });

    act(() =>
      document.querySelector('[data-browser-surface="child"]')?.remove(),
    );

    await waitFor(() => {
      expect(document.body.style.backgroundColor).toBe("rgb(39, 49, 58)");
      expect(meta.content).toBe("rgb(39, 49, 58)");
    });
  });

  test("別の画面が覆っている間だけ、後ろの壁に使う色をその画面の色にすること", async () => {
    const readCoverColor = () =>
      document.documentElement.style.getPropertyValue(
        "--browser-surface-cover",
      );

    act(() => {
      document.body.insertAdjacentHTML(
        "beforeend",
        '<div data-browser-surface="child"><div style="background-color:rgb(229, 238, 240)"></div></div>',
      );
    });
    await waitFor(() => {
      expect(readCoverColor()).toBe("rgb(229, 238, 240)");
    });

    act(() =>
      document.querySelector('[data-browser-surface="child"]')?.remove(),
    );
    await waitFor(() => {
      expect(readCoverColor()).toBe("");
    });
  });

  describe("斜めの明暗のある画面が覆っている場合", () => {
    test("上の端とテーマ色は濃い側の色に、下の端は明るい側の色にすること", async () => {
      act(() => {
        document.body.insertAdjacentHTML(
          "beforeend",
          '<section><div data-browser-surface="child"><div style="background-color:rgb(200, 100, 50)"></div></div><div data-play-ground-split style="color:rgb(204, 230, 255)"></div></section>',
        );
      });

      await waitFor(() => {
        expect({
          theme: meta.content,
          top: document.documentElement.style.getPropertyValue(
            "--browser-surface",
          ),
          bottom: document.documentElement.style.getPropertyValue(
            "--browser-surface-bottom",
          ),
        }).toEqual({
          theme: "rgb(160, 90, 50)",
          top: "rgb(160, 90, 50)",
          bottom: "rgb(200, 100, 50)",
        });
      });

      document.querySelector("section")?.remove();
    });
  });

  describe("画面の行き来が動いている場合", () => {
    let endMotion: () => void;

    beforeEach(() => {
      const finished = new Promise<void>((resolve) => {
        endMotion = resolve;
      });
      vi.stubGlobal(
        "matchMedia",
        vi.fn(() => ({ matches: false })),
      );
      Object.defineProperty(document, "startViewTransition", {
        configurable: true,
        value: (update: () => Promise<void>) => {
          const updateCallbackDone = update();
          return {
            ready: updateCallbackDone,
            finished,
            updateCallbackDone,
            skipTransition: vi.fn(),
          };
        },
      });
    });

    afterEach(() => {
      Reflect.deleteProperty(document, "startViewTransition");
      vi.unstubAllGlobals();
    });

    test("動きが終わるまで前の画面の色を残し、終わったら次の画面の色にすること", async () => {
      await runScreenTransition("enter-piece", () => {
        document.body.insertAdjacentHTML(
          "beforeend",
          '<div data-browser-surface="child"><div style="background-color:rgb(229, 238, 240)"></div></div>',
        );
      });
      await waitFor(() => {
        expect(document.body.style.backgroundColor).toBe("rgb(229, 238, 240)");
      });
      const colorsInMotion = {
        theme: meta.content,
        previous: document.documentElement.style.getPropertyValue(
          "--browser-surface-previous",
        ),
      };
      endMotion();

      expect(colorsInMotion).toEqual({
        theme: "rgb(39, 49, 58)",
        previous: "rgb(39, 49, 58)",
      });
      await waitFor(() => {
        expect(meta.content).toBe("rgb(229, 238, 240)");
      });

      document.querySelector('[data-browser-surface="child"]')?.remove();
    });

    test("動いている上端の帯の色を、テーマ色へ写すこと", async () => {
      const edge = document.createElement("div");
      edge.dataset.browserEdge = "top";
      edge.style.backgroundColor = "rgb(120, 130, 140)";
      document.body.append(edge);

      await runScreenTransition("enter-piece", () => {});

      await waitFor(() => {
        expect(meta.content).toBe("rgb(120, 130, 140)");
      });
      endMotion();
      await waitFor(() => {
        expect(meta.content).toBe("rgb(39, 49, 58)");
      });
      edge.remove();
    });
  });

  describe("操作に合わせて色の変わる画面が開いている場合", () => {
    let wall: HTMLElement;
    let edge: HTMLElement;

    function changeWallColor() {
      act(() => {
        wall.style.backgroundColor = "rgb(228, 238, 216)";
        wall.dataset.browserSurfaceVaries = "second";
      });
    }

    beforeEach(async () => {
      edge = document.createElement("div");
      edge.dataset.browserEdge = "top";
      wall = document.createElement("div");
      wall.dataset.browserSurface = "self";
      wall.dataset.browserSurfaceVaries = "first";
      wall.style.backgroundColor = "rgb(238, 229, 250)";
      header.remove();
      act(() => document.body.append(edge, wall));
      await waitFor(() => {
        expect(meta.content).toBe("rgb(238, 229, 250)");
      });
    });

    afterEach(() => {
      edge.remove();
      wall.remove();
    });

    test("画面全体の計算をやり直させずに、端の帯とテーマ色を変えること", async () => {
      changeWallColor();

      await waitFor(() => {
        expect(edge.style.backgroundColor).toBe("rgb(228, 238, 216)");
      });

      expect(meta.content).toBe("rgb(228, 238, 216)");
      expect(
        document.documentElement.style.getPropertyValue("--browser-surface"),
      ).toBe("rgb(238, 229, 250)");
    });

    describe("色が変わった後の場合", () => {
      beforeEach(async () => {
        changeWallColor();
        await waitFor(() => {
          expect(edge.style.backgroundColor).toBe("rgb(228, 238, 216)");
        });
      });

      test("別の画面へ移ったら、端の帯に残した色を消すこと", async () => {
        act(() => wall.replaceWith(header));

        await waitFor(() => {
          expect(edge.style.backgroundColor).toBe("");
        });
      });
    });
  });

  test("表示モードの変更後の色をbodyへ反映すること", async () => {
    act(() => {
      header.style.backgroundColor = "rgb(28, 41, 45)";
      document.documentElement.classList.add("dark");
    });

    await waitFor(() => {
      expect(document.body.style.backgroundColor).toBe("rgb(28, 41, 45)");
      expect(meta.content).toBe("rgb(28, 41, 45)");
    });
  });

  test("終了したら元の背景とテーマ色を復元すること", () => {
    hook.unmount();

    expect(document.documentElement.style.backgroundColor).toBe(
      "rgb(10, 20, 30)",
    );
    expect(document.body.style.backgroundColor).toBe("rgb(40, 50, 60)");
    expect(
      document.documentElement.style.getPropertyValue("--browser-surface"),
    ).toBe("initial");
    expect(meta.content).toBe("#123456");
  });
});

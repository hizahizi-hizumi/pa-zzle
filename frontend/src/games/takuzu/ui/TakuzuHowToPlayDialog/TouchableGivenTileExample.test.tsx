import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import { TakuzuBoard } from "@/games/takuzu/ui/board/TakuzuBoard";
import { givenTileStrip } from "@/games/takuzu/ui/TakuzuHowToPlayDialog/figure-boards";
import { TouchableGivenTileExample } from "@/games/takuzu/ui/TakuzuHowToPlayDialog/TouchableGivenTileExample";
import { playSound, type SoundEffect } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({
  REPEATED_SOUND_VARIATION: {},
  defineSoundEffect: (url: string) => ({ url }),
  playLayeredSound: vi.fn(),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
}));

/** 数字の揺れ。動かした要素と、揺れ方・長さを記録する。 */
const animate = vi.fn();

afterEach(() => {
  cleanup();
  vi.mocked(playSound).mockClear();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(Element.prototype, "animate");
});

/** 例の判定の言葉。図の名前は、見えている判定の言葉と凡例から付く。 */
function readVerdict(): string | null {
  if (screen.queryByRole("figure", { name: /^変えられない/ })) {
    return "変えられない";
  }
  return screen.queryByRole("figure", { name: /^変えられる/ })
    ? "変えられる"
    : null;
}

function readCellNames(): string[] {
  return screen
    .getAllByRole("button")
    .map((button) => button.getAttribute("aria-label") ?? "")
    .filter((name) => /^\d行\d列/.test(name));
}

/** 押す所の手がかり（破線の枠）が付いているか。手がかりは読み上げない見た目だけの印なので、枠の有無で見る。 */
function hasHint(): boolean {
  return document.querySelector(".border-dashed") !== null;
}

/** 鳴らした音の、音声ファイルの名前。 */
function listPlayedSounds(): (string | undefined)[] {
  return vi
    .mocked(playSound)
    .mock.calls.map(
      ([sound]) => (sound as SoundEffect).url.match(/([\w-]+)\.flac/)?.[1],
    );
}

describe("TouchableGivenTileExample", () => {
  /** 本番の盤面で、最初からある数字を押して通らなかったときの揺れ方と長さ。 */
  let productionShake: unknown[] = [];

  beforeEach(() => {
    animate.mockClear();
    Element.prototype.animate = animate as unknown as Element["animate"];
    render(
      <TakuzuBoard
        size={2}
        cells={[
          { cell: "a", given: true, inViolatingRun: false },
          { cell: null, given: false, inViolatingRun: false },
          { cell: null, given: false, inViolatingRun: false },
          { cell: null, given: false, inViolatingRun: false },
        ]}
        lineViolations={[]}
        operation={{ id: 1, type: "invalid", cellIndex: 0 }}
        interactionDisabled={false}
        onCycleCell={vi.fn()}
        onPlaceCell={vi.fn()}
      />,
    );
    productionShake = animate.mock.calls[0] ?? [];
    cleanup();
    animate.mockClear();
    render(
      <HowToPlayExamplePanel resettable>
        <TouchableGivenTileExample board={givenTileStrip} />
      </HowToPlayExamplePanel>,
    );
  });

  test("触る前は、手がかりを付けた最初からある数字を押す手の答え ✕ 変えられない と、色の凡例を添えること", () => {
    const verdict = readVerdict();
    const legend = screen.queryByRole("figure", { name: /最初から ?入れた$/ });
    const hinted = hasHint();
    const cellNames = readCellNames();

    expect(verdict).toBe("変えられない");
    expect(legend).not.toBeNull();
    expect(hinted).toBe(true);
    expect(cellNames).toEqual(["1行1列 0 固定", "1行2列 0", "1行3列 1 固定"]);
  });

  test("最初からある数字を押すと、本番の盤面と同じ揺れを再生して変わらず、✕ 変えられない のまま手がかりが消えること", () => {
    const given = screen.getByRole("button", { name: "1行1列 0 固定" });

    fireEvent.click(given);
    const shakenTile = animate.mock.contexts[0];
    const verdict = readVerdict();
    const hinted = hasHint();
    const [givenCellName] = readCellNames();
    const resetDisabled = screen.getByRole<HTMLButtonElement>("button", {
      name: "例を元に戻す",
    }).disabled;

    expect(productionShake).not.toEqual([]);
    expect(animate.mock.calls).toEqual([productionShake]);
    expect(shakenTile).toBe(given.querySelector("[data-takuzu-tile]"));
    expect(verdict).toBe("変えられない");
    expect(hinted).toBe(false);
    expect(givenCellName).toBe("1行1列 0 固定");
    expect(resetDisabled).toBe(false);
  });

  test("入れた数字を押すと、本番と同じ順に変わり、✓ 変えられる に替わること", () => {
    fireEvent.click(screen.getByRole("button", { name: "1行2列 0" }));
    const verdict = readVerdict();
    const enteredCellName = readCellNames()[1];

    expect(verdict).toBe("変えられる");
    expect(enteredCellName).toBe("1行2列 1");
  });

  const soundCases = [
    {
      target: "最初からある数字",
      sound: "通らない音",
      name: "1行1列 0 固定",
      expected: "invalid",
    },
    {
      target: "入れた数字",
      sound: "入れた音",
      name: "1行2列 0",
      expected: "tile-b-placed",
    },
  ];

  test.each(soundCases)(
    "$target を押すと、本番と同じ $sound を鳴らすこと: $name",
    ({ name, expected }) => {
      fireEvent.click(screen.getByRole("button", { name }));
      const sounds = listPlayedSounds();

      expect(sounds).toEqual([expected]);
    },
  );

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      vi.stubGlobal(
        "matchMedia",
        vi.fn(() => ({ matches: true }) as MediaQueryList),
      );
    });

    test("本番の盤面と同じく、最初からある数字を揺らさずに変えないこと", () => {
      fireEvent.click(screen.getByRole("button", { name: "1行1列 0 固定" }));
      const [givenCellName] = readCellNames();

      expect(animate).not.toHaveBeenCalled();
      expect(givenCellName).toBe("1行1列 0 固定");
    });

    const reducedMotionSoundCases = [
      {
        behavior:
          "画面が何も変わらない最初からある数字を押しても音を鳴らさない",
        name: "1行1列 0 固定",
        expected: [],
      },
      {
        behavior: "入れた数字を押すと入れた音を鳴らす",
        name: "1行2列 0",
        expected: ["tile-b-placed"],
      },
    ];

    test.each(reducedMotionSoundCases)(
      "本番と同じく、$behavior こと: $name",
      ({ name, expected }) => {
        fireEvent.click(screen.getByRole("button", { name }));
        const sounds = listPlayedSounds();

        expect(sounds).toEqual(expected);
      },
    );
  });
});

import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import {
  clueExamples,
  eraseExamples,
  extendExamples,
  type FleetPuzzleHowToPlayExample,
  fleetExamples,
  formingExample,
  givenExamples,
  lineExamples,
  pressPlacedShipExamples,
  secondaryPressExample,
} from "@/games/fleet-puzzle/ui/FleetPuzzleHowToPlayDialog/figure-boards";
import {
  type FleetPuzzleExampleCaption,
  TouchableExample,
} from "@/games/fleet-puzzle/ui/FleetPuzzleHowToPlayDialog/TouchableExample";
import { playSound, type SoundEffect } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({
  REPEATED_SOUND_VARIATION: {},
  defineSoundEffect: (url: string) => ({ url }),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.mocked(playSound).mockClear();
});

function renderExample(
  example: FleetPuzzleHowToPlayExample,
  caption: FleetPuzzleExampleCaption,
) {
  render(
    <HowToPlayExamplePanel resettable>
      <TouchableExample example={example} caption={caption} />
    </HowToPlayExamplePanel>,
  );
}

function press(name: RegExp) {
  fireEvent.click(screen.getByRole("button", { name }));
}

function hasCaption(name: string): boolean {
  return screen.queryByRole("figure", { name }) !== null;
}

function countHints(): number {
  return document.querySelectorAll("[data-how-to-play-press-hint]").length;
}

function listPlayedSounds(): (string | undefined)[] {
  return vi
    .mocked(playSound)
    .mock.calls.map(
      ([sound]) => (sound as SoundEffect).url.match(/([\w-]+)\.flac/)?.[1],
    );
}

function isResetDisabled(): boolean {
  return screen.getByRole<HTMLButtonElement>("button", {
    name: "例を元に戻す",
  }).disabled;
}

describe("TouchableExample", () => {
  describe("数字のルールのできる形の場合", () => {
    beforeEach(() => {
      renderExample(clueExamples[0], { kind: "rule", rule: "clue" });
    });

    test("触る前は、できる形の判定と手がかりを出し、元に戻すを押せなくすること", () => {
      expect(hasCaption("数字どおり")).toBe(true);
      expect(countHints()).toBe(1);
      expect(isResetDisabled()).toBe(true);
      expect(listPlayedSounds()).toEqual([]);
    });

    test("手がかりの所を押すと、本番の音を鳴らし、違反を知らせること", () => {
      press(/^3行1列/);

      expect(hasCaption("数字より多い")).toBe(true);
      expect(
        screen.getByRole("button", { name: "3行目の数字 1 船が多い" }),
      ).toBeTruthy();
      expect(countHints()).toBe(0);
      expect(listPlayedSounds()).toEqual(["ship-placed"]);
    });

    test("元に戻すを押すと、触る前の形と手がかりに戻ること", () => {
      press(/^3行1列/);
      press(/^例を元に戻す$/);

      expect(hasCaption("数字どおり")).toBe(true);
      expect(countHints()).toBe(1);
      expect(isResetDisabled()).toBe(true);
    });
  });

  test("一覧のルールで、長すぎる船ができたわけを言うこと", () => {
    renderExample(fleetExamples[0], { kind: "rule", rule: "fleet" });

    press(/^1行3列/);

    expect(hasCaption("一覧に無い・長すぎる船")).toBe(true);
    expect(
      screen.getByRole("listitem", { name: /^2マスの船.*決まりに反している$/ }),
    ).toBeTruthy();
  });

  test("最初から見えているマスを押しても変えず、変えられない音を鳴らすこと", () => {
    renderExample(givenExamples.single, { kind: "fact", text: "1マスの船" });

    press(/^2行2列/);

    expect(
      screen.getByRole("button", { name: "2行2列 1マスの船 最初から" }),
    ).toBeTruthy();
    expect(isResetDisabled()).toBe(true);
    expect(listPlayedSounds()).toEqual(["given-pressed"]);
  });

  test("見えている船にくっつけて置くと、見どころの言葉を違反の言葉に替えること", () => {
    renderExample(givenExamples.single, { kind: "fact", text: "1マスの船" });

    press(/^2行3列/);

    expect(hasCaption("くっついた船")).toBe(true);
  });

  test("両端が決まると、船の形になったと言うこと", () => {
    renderExample(formingExample, { kind: "forming" });
    const undecided = hasCaption("形はまだ決まらない");

    press(/^1行2列/);

    expect(undecided).toBe(true);
    expect(hasCaption("船の形になった")).toBe(true);
  });

  test.each([
    ["「船」で押すと空白に戻る", pressPlacedShipExamples.ship, "空白"],
    ["「海」で押すと海に替わる", pressPlacedShipExamples.water, "海"],
  ] as const)(
    "置いた船を%sこと。言葉も替え、手がかりを消すこと",
    (_, example, content) => {
      renderExample(example, { kind: "fact", text: "前", doneText: "後" });
      const before = hasCaption("前");

      press(/^2行2列/);

      expect(before).toBe(true);
      expect(
        screen.getByRole("button", { name: `2行2列 ${content}` }),
      ).toBeTruthy();
      expect(hasCaption("後")).toBe(true);
      expect(countHints()).toBe(0);
    },
  );

  test("合った数字を押すと残りを海にし、クリア音は鳴らさないこと", () => {
    const [example] = lineExamples;
    renderExample(example, { kind: "line", line: example.move.line });

    press(/^1行目の数字/);

    expect(screen.getByRole("button", { name: "1行3列 海" })).toBeTruthy();
    expect(hasCaption("海になった")).toBe(true);
    expect(countHints()).toBe(0);
    expect(listPlayedSounds()).toEqual(["water-placed"]);
  });

  test("合った数字の例で船をくっつけると、判定にくっついたわけを添えること", () => {
    const [example] = lineExamples;
    renderExample(example, { kind: "line", line: example.move.line });

    press(/^2行2列/);

    expect(hasCaption("海になる・くっついた船")).toBe(true);
  });

  test("足りない数字を押すと、盤面を変えず、手がかりを消して弾かれた音を鳴らすこと", () => {
    const [, example] = lineExamples;
    renderExample(example, { kind: "line", line: example.move.line });

    press(/^1行目の数字/);

    expect(screen.getByRole("button", { name: "1行3列 空白" })).toBeTruthy();
    expect(hasCaption("船が足りない")).toBe(true);
    expect(countHints()).toBe(0);
    expect(listPlayedSounds()).toEqual(["clue-refused"]);
  });
});

describe("盤面を指やマウスで操作する場合", () => {
  const boardWidthPx = 300;

  /** 数字の帯の無い3マスの盤面の、上から2行目。 */
  function pointAt(column: number) {
    return {
      clientX: (column + 0.5) * (boardWidthPx / 3),
      clientY: boardWidthPx / 2,
      isPrimary: true,
      pointerId: 1,
      pointerType: "touch",
    };
  }

  function getBoard(): HTMLElement {
    return screen.getByRole("group", { name: "戦艦パズル盤面" });
  }

  function traceRow() {
    fireEvent.pointerDown(getBoard(), pointAt(0));
    fireEvent.pointerMove(getBoard(), pointAt(1));
    fireEvent.pointerMove(getBoard(), pointAt(2));
  }

  function listRow(): (string | null | undefined)[] {
    return [1, 2, 3].map(
      (column) =>
        screen
          .getByRole("button", { name: new RegExp(`^2行${column}列 `) })
          .getAttribute("aria-label")
          ?.split(" ")[1],
    );
  }

  beforeEach(() => {
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 0, boardWidthPx, boardWidthPx),
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test("右クリックの例で、右のボタンで押すと海になったと言うこと", () => {
    renderExample(secondaryPressExample, {
      kind: "fact",
      text: "「船」を選んだまま",
      doneText: "海になった",
    });
    const rightButton = { ...pointAt(1), pointerType: "mouse", button: 2 };

    fireEvent.pointerDown(getBoard(), rightButton);
    fireEvent.pointerUp(getBoard(), rightButton);

    expect(listRow()).toEqual(["空白", "海", "空白"]);
    expect(hasCaption("海になった")).toBe(true);
  });

  test("置いた船をなぞって離すと、空白に戻ったと言い、手がかりを消すこと", () => {
    renderExample(eraseExamples.ship, {
      kind: "fact",
      text: "並んだ船",
      doneText: "空白に戻った",
    });
    const hintsBefore = countHints();

    traceRow();
    const hintsWhileTracing = countHints();
    fireEvent.pointerUp(getBoard(), pointAt(2));

    expect(listRow()).toEqual(["空白", "空白", "空白"]);
    expect(listPlayedSounds()).toContain("emptied");
    expect(hasCaption("空白に戻った")).toBe(true);
    expect([hintsBefore, hintsWhileTracing, countHints()]).toEqual([1, 0, 0]);
    expect(isResetDisabled()).toBe(false);
  });

  test("海を選んだ例でなぞると海が続き、元に戻すと手がかりに戻ること", () => {
    renderExample(extendExamples.water, {
      kind: "fact",
      text: "「海」でなぞる",
    });

    traceRow();
    fireEvent.pointerUp(getBoard(), pointAt(2));
    const traced = listRow();
    press(/^例を元に戻す$/);

    expect(traced).toEqual(["海", "海", "海"]);
    expect(listPlayedSounds()).toContain("water-placed");
    expect(listRow()).toEqual(["空白", "空白", "空白"]);
    expect(countHints()).toBe(1);
  });
});

import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import type { ReactElement } from "react";

import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import type { FukumenzanSelection } from "@/games/fukumenzan/play/fukumenzan-play-state";
import { getExampleLetterIndex } from "@/games/fukumenzan/ui/FukumenzanHowToPlayDialog/example-board";
import {
  candidateOperationExample,
  carryTwoRuleExample,
  differentLetterRuleExample,
  type FukumenzanHowToPlayExample,
  getExampleProblem,
  leadingZeroRuleExamples,
  miscalculationLineRuleExample,
  moveOperationExample,
  placeOperationExample,
  replaceOperationExample,
  returnOperationExample,
  sameLetterRuleExample,
  sumRuleExamples,
  usedCandidateOperationExample,
} from "@/games/fukumenzan/ui/FukumenzanHowToPlayDialog/example-definitions";
import { TouchableExample } from "@/games/fukumenzan/ui/FukumenzanHowToPlayDialog/TouchableExample";
import { fukumenzanToneClassNames } from "@/games/fukumenzan/ui/fukumenzan-tone";
import {
  playLayeredSound,
  playSound,
  type SoundEffect,
} from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/audio/sound-effects")>()),
  playSound: vi.fn(),
  playLayeredSound: vi.fn(),
}));

/** クリア演出の動き。すぐ終える。 */
const animate = vi.fn(function createFinishedAnimation(): Animation {
  return {
    finished: Promise.resolve(),
    cancel: vi.fn(),
  } as unknown as Animation;
});

beforeEach(() => {
  animate.mockClear();
  Element.prototype.animate = animate as unknown as Element["animate"];
});

afterEach(() => {
  cleanup();
  vi.mocked(playSound).mockClear();
  vi.mocked(playLayeredSound).mockClear();
  Reflect.deleteProperty(Element.prototype, "animate");
  Reflect.deleteProperty(document, "elementFromPoint");
});

const touch = { pointerType: "touch", button: 0, isPrimary: true };

/** 本番と同じく、元に戻すボタンを持つ例の面に置いて描く。 */
function renderInPanel(example: ReactElement): void {
  render(<HowToPlayExamplePanel resettable>{example}</HowToPlayExamplePanel>);
}

function renderExample(
  example: FukumenzanHowToPlayExample,
  {
    notesMode,
    selection,
  }: { notesMode?: boolean; selection?: FukumenzanSelection } = {},
): void {
  renderInPanel(
    <TouchableExample
      example={example}
      initialNotesMode={notesMode}
      initialSelection={selection}
    />,
  );
}

/** 例の式の文字を選んだ選び。 */
function selectLetter(
  example: FukumenzanHowToPlayExample,
  letter: string,
): FukumenzanSelection {
  return {
    kind: "letter",
    letter: getExampleLetterIndex(getExampleProblem(example), letter),
  };
}

function getFigures(): HTMLElement[] {
  return screen.getAllByRole("figure");
}

function getEquation(figure = getFigures()[0]!) {
  return within(within(figure).getByRole("group", { name: "式" }));
}

function getCardRow(figure = getFigures()[0]!) {
  return within(within(figure).getByRole("group", { name: "札" }));
}

/** 文字の最初の場所。 */
function getLetter(name: string): HTMLElement {
  return getEquation().getAllByRole("button", { name })[0]!;
}

function pressLetter(name: string): void {
  fireEvent.click(getLetter(name));
}

function countLetters(name: string | RegExp): number {
  return getEquation().queryAllByRole("button", { name }).length;
}

function listCardNames(): (string | null)[] {
  return getCardRow()
    .getAllByRole("button")
    .map((card) => card.getAttribute("aria-label"));
}

/** 手がかりを重ねた押す所の読み上げ名。手がかりが無ければ `null`。 */
function readHintTarget(): string | null {
  const button = document
    .querySelector("[data-how-to-play-press-hint]")
    ?.closest("button");
  if (!button) {
    return null;
  }
  return button.getAttribute("aria-label") ?? button.textContent;
}

function getNotesToggle(): HTMLElement {
  return within(getFigures()[0]!).getByRole("button", { name: "メモ" });
}

/** 鳴らした1つの音の名前を、鳴らした順に並べる。 */
function listPlayedSounds(): (string | undefined)[] {
  return vi
    .mocked(playSound)
    .mock.calls.map(
      ([sound]) => (sound as SoundEffect).url.match(/([\w-]+)\.flac/)?.[1],
    );
}

function pressCard(name: string): void {
  fireEvent.click(getCardRow().getByRole("button", { name }));
}

/** 例の下の言葉。判定の例では判定と、添えたわけ。 */
function readVerdict(): string {
  let caption = "";
  screen.getByRole("figure", {
    name: (name) => {
      caption = name;
      return true;
    },
  });
  return caption;
}

function isResetShown(): boolean {
  return !screen.getByRole<HTMLButtonElement>("button", {
    name: "例を元に戻す",
  }).disabled;
}

function hasClassTokens(element: Element, classNames: string): boolean {
  return classNames
    .split(" ")
    .every((token) => element.querySelector(`[class~="${token}"]`) !== null);
}

/** 本番と同じく、十の位の線を引いた式の段かどうか。 */
function hasNoticeLine(): boolean {
  return hasClassTokens(
    getLetter("D に 8").closest("[role=group]")!,
    fukumenzanToneClassNames.noticeLine,
  );
}

function hasNoticeTile(name: string): boolean {
  return getEquation()
    .getAllByRole("button", { name })
    .some((tile) => hasClassTokens(tile, fukumenzanToneClassNames.notice));
}

/** 指で運び始め、離さずに落とし先の上まで動かす。 */
function startDragByTouch(source: HTMLElement): void {
  fireEvent.pointerDown(source, {
    ...touch,
    pointerId: 1,
    clientX: 100,
    clientY: 500,
  });
  fireEvent.pointerMove(source, {
    ...touch,
    pointerId: 1,
    clientX: 100,
    clientY: 200,
  });
}

/** 指で運んで、落とし先の上で離す。落とし先は指の下の要素として返す。 */
function dragByTouch(source: HTMLElement, target: HTMLElement): void {
  document.elementFromPoint = vi.fn((x: number, y: number) =>
    x === 100 && y === 200 ? target : null,
  );
  startDragByTouch(source);
  fireEvent.pointerUp(source, {
    ...touch,
    pointerId: 1,
    clientX: 100,
    clientY: 200,
  });
}

describe("TouchableExample", () => {
  describe("札を入れる例の場合", () => {
    beforeEach(() => {
      renderExample(placeOperationExample);
    });

    test("触る前は札の並びの 5〜9 の段だけを見せ、8 の札に手がかりを付け、メモの切り替えを出さず、元に戻すボタンを押せないこと", () => {
      const cards = listCardNames();
      const hint = readHintTarget();
      const notesToggle = within(getFigures()[0]!).queryByRole("button", {
        name: "メモ",
      });
      const resettable = isResetShown();

      expect(cards).toEqual(["5 の札", "6 の札", "7 の札", "8 の札", "9 の札"]);
      expect(hint).toBe("8 の札");
      expect(notesToggle).toBeNull();
      expect(resettable).toBe(false);
    });

    test("札を押すと手がかりを D へ移すこと", () => {
      pressCard("8 の札");

      const hint = readHintTarget();

      expect(hint).toBe("D");
    });

    test("D を先に押すと、手がかりを 8 の札に付けたままにすること", () => {
      pressLetter("D");

      const hint = readHintTarget();

      expect(hint).toBe("8 の札");
    });

    test("札を D へ運ぶと D の全部の場所に入ること", () => {
      dragByTouch(
        getCardRow().getByRole("button", { name: "8 の札" }),
        getEquation().getAllByRole("button", { name: "D" })[1]!,
      );

      const filled = countLetters("D に 8");

      expect(filled).toBe(4);
    });

    describe("8 の札を選んだ場合", () => {
      beforeEach(() => {
        pressCard("8 の札");
      });

      test("D を押すと、D の全部の場所に 8 が入り、手がかりを消して、元に戻すボタンを押せるようにし、本番と同じく札を入れる音を鳴らすこと", () => {
        pressLetter("D");

        const filled = countLetters("D に 8");
        const hint = readHintTarget();
        const resettable = isResetShown();
        const sounds = listPlayedSounds();

        expect(filled).toBe(4);
        expect(hint).toBeNull();
        expect(resettable).toBe(true);
        expect(sounds).toEqual(["placed"]);
      });
    });

    describe("D を選んだ場合", () => {
      beforeEach(() => {
        pressLetter("D");
      });

      test("札を押すと、D の全部の場所に 8 が入り、手がかりを消すこと", () => {
        pressCard("8 の札");

        const filled = countLetters("D に 8");
        const hint = readHintTarget();

        expect(filled).toBe(4);
        expect(hint).toBeNull();
      });
    });
  });

  describe("札を入れる例で D に 8 が入った姿の場合", () => {
    beforeEach(() => {
      renderExample({ ...placeOperationExample, placed: { D: 8 } });
    });

    test("押すだけの空の文字では指のスクロールを止めず、札の入った文字と札では止めること", () => {
      const emptyLetterScrolls =
        getLetter("E").classList.contains("touch-manipulation");
      const placedLettersLocked = getEquation()
        .getAllByRole("button", { name: "D に 8" })
        .every((tile) => tile.classList.contains("touch-none"));
      const cardLocked = getCardRow()
        .getByRole("button", { name: "9 の札" })
        .classList.contains("touch-none");

      expect(emptyLetterScrolls).toBe(true);
      expect(placedLettersLocked).toBe(true);
      expect(cardLocked).toBe(true);
    });
  });

  describe("札を入れる例を2つ並べた場合", () => {
    beforeEach(() => {
      render(
        <>
          <HowToPlayExamplePanel resettable>
            <TouchableExample example={placeOperationExample} />
          </HowToPlayExamplePanel>
          <HowToPlayExamplePanel resettable>
            <TouchableExample example={placeOperationExample} />
          </HowToPlayExamplePanel>
        </>,
      );
    });

    test("ほかの例の文字の上で離しても札を入れないこと", () => {
      const [first, second] = getFigures();
      dragByTouch(
        getCardRow(first).getByRole("button", { name: "8 の札" }),
        getEquation(second).getAllByRole("button", { name: "D" })[0]!,
      );

      const filled = screen.queryAllByRole("button", { name: "D に 8" });

      expect(filled).toEqual([]);
    });
  });

  describe("同じ文字のルールの例の場合", () => {
    beforeEach(() => {
      renderExample(sameLetterRuleExample);
    });

    test("空の式から始め、8 の札に手がかりを付け、起きたことはまだ言わないこと", () => {
      const filled = countLetters(/ に /);
      const hint = readHintTarget();
      const caption = readVerdict();

      expect(filled).toBe(0);
      expect(hint).toBe("8 の札");
      expect(caption).toBe("");
    });

    const orders = [
      ["札から D", () => pressCard("8 の札"), () => pressLetter("D")],
      ["D から札", () => pressLetter("D"), () => pressCard("8 の札")],
    ] as const;

    describe.each(orders)("%s の順で押す場合", (_, pressFirst, pressSecond) => {
      beforeEach(() => {
        pressFirst();
      });

      test("2つ目を押すと、D の全部の場所に 8 が入ったと言い、手がかりを消すこと", () => {
        pressSecond();

        const filled = countLetters("D に 8");
        const caption = readVerdict();
        const hint = readHintTarget();

        expect(filled).toBe(4);
        expect(caption).toBe("4つの D に 8 が入る");
        expect(hint).toBeNull();
      });
    });
  });

  describe("違う文字のルールの例の場合", () => {
    beforeEach(() => {
      renderExample(differentLetterRuleExample);
    });

    test("触る前は D に手がかりを付けること", () => {
      const hint = readHintTarget();

      expect(hint).toBe("D に 8");
    });

    test("D を押しても、運ぶまで D に手がかりを付けたままにすること", () => {
      pressLetter("D に 8");

      const hint = readHintTarget();

      expect(hint).toBe("D に 8");
    });

    test("D の 8 を E へ運ぶと、8 が E へ移り D が空いたと言い、手がかりを消すこと", () => {
      dragByTouch(getLetter("D に 8"), getLetter("E"));

      const emptied = countLetters("D");
      const moved = countLetters("E に 8");
      const caption = readVerdict();
      const hint = readHintTarget();

      expect(emptied).toBe(4);
      expect(moved).toBe(1);
      expect(caption).toBe("8 が E へ移り D が空く");
      expect(hint).toBeNull();
    });
  });

  describe("繰り上がりが2になる例の場合", () => {
    beforeEach(() => {
      renderExample(carryTwoRuleExample);
    });

    test("3段の式で、一の位の繰り上がりを言い、1 の札に手がかりを付けること", () => {
      const letters = getEquation().getAllByRole("button", {
        name: /^[FJ]/,
      }).length;
      const caption = readVerdict();
      const hint = readHintTarget();

      expect(letters).toBe(6);
      expect(caption).toBe("一の位は 8+9+8=25 で2繰り上がる");
      expect(hint).toBe("1 の札");
    });

    describe("1 の札を選んだ場合", () => {
      beforeEach(() => {
        pressCard("1 の札");
      });

      test("F を押すと、十の位が合って解けたと言い、本番のクリアの演出と音を出すこと", () => {
        pressLetter("F");

        const caption = readVerdict();
        const layeredSounds = vi.mocked(playLayeredSound).mock.calls.length;

        expect(caption).toBe("十の位も 1+8+8+2=19 で合って解けた");
        expect(animate).toHaveBeenCalled();
        expect(layeredSounds).toBe(1);
      });
    });
  });

  describe("繰り上がりが2になる例で F に違う札が入った姿の場合", () => {
    beforeEach(() => {
      renderExample({
        ...carryTwoRuleExample,
        placed: { ...carryTwoRuleExample.placed, F: 2 },
      });
    });

    test("十の位の足し算と合わないことを言うこと", () => {
      const caption = readVerdict();

      expect(caption).toBe("十の位は 2+8+8+2=20 で合わない");
    });
  });

  describe("繰り上がりが2になる例を解いた姿の場合", () => {
    beforeEach(() => {
      renderExample({
        ...carryTwoRuleExample,
        placed: { ...carryTwoRuleExample.placed, F: 1 },
      });
    });

    test("札を押しても受け付けないこと", () => {
      const soundsBefore = listPlayedSounds().length;
      pressLetter("F に 1");
      fireEvent.click(
        getCardRow().getByRole("button", { name: "1 の札の場所" }),
      );

      const filled = countLetters("F に 1");
      const soundsAfter = listPlayedSounds().length;

      expect(filled).toBe(2);
      expect(soundsAfter).toBe(soundsBefore);
    });
  });

  describe("線の例の場合", () => {
    beforeEach(() => {
      renderExample(miscalculationLineRuleExample);
    });

    test("触る前は線が無いことを言い、0 の札に手がかりを付けること", () => {
      const caption = readVerdict();
      const hint = readHintTarget();

      expect(caption).toBe("一の位が空いていて線が出ない");
      expect(hint).toBe("0 の札");
    });

    describe("0 の札を選んだ場合", () => {
      beforeEach(() => {
        pressCard("0 の札");
      });

      test("U を押すと、十の位に本番と同じ線を引き、線が出たと言うこと", () => {
        pressLetter("U");

        const lined = hasNoticeLine();
        const caption = readVerdict();

        expect(lined).toBe(true);
        expect(caption).toBe("十の位の答えの下に線が出る");
      });
    });
  });

  describe("札の入った文字へ別の札を入れる例の場合", () => {
    beforeEach(() => {
      renderExample(replaceOperationExample);
    });

    test("触る前は 8 の札に手がかりを付けること", () => {
      const hint = readHintTarget();

      expect(hint).toBe("8 の札");
    });

    test("8 を運んでいる間は、8 の手がかりを消して落とし先の D に付けること", () => {
      startDragByTouch(getCardRow().getByRole("button", { name: "8 の札" }));

      const hintCount = document.querySelectorAll(
        "[data-how-to-play-press-hint]",
      ).length;
      const hint = readHintTarget();

      expect(hintCount).toBe(1);
      expect(hint).toBe("D に 6");
    });

    test("8 を落とし先の D の上まで運ぶと、D の輪郭が示すので手がかりを重ねないこと", () => {
      document.elementFromPoint = vi.fn(() => getLetter("D に 6"));
      startDragByTouch(getCardRow().getByRole("button", { name: "8 の札" }));

      const hint = readHintTarget();

      expect(hint).toBeNull();
    });

    describe("8 の札を選んだ場合", () => {
      beforeEach(() => {
        pressCard("8 の札");
      });

      test("D を押すと、8 が入り、前の 6 が札の並びへ戻ること", () => {
        pressLetter("D に 6");

        const filled = countLetters("D に 8");
        const returned = getCardRow().queryByRole("button", {
          name: "6 の札",
        });

        expect(filled).toBe(4);
        expect(returned).not.toBeNull();
      });
    });
  });

  describe("札を別の文字へ移す例の場合", () => {
    beforeEach(() => {
      renderExample(moveOperationExample);
    });

    test("U の札を D へ運ぶと、札が D へ移り、元の文字が空になって手がかりを消すこと", () => {
      dragByTouch(getLetter("U に 8"), getLetter("D"));

      const moved = countLetters("D に 8");
      const emptied = countLetters("U");
      const hint = readHintTarget();

      expect(moved).toBe(4);
      expect(emptied).toBe(2);
      expect(hint).toBeNull();
    });

    describe("U を選んだ場合", () => {
      beforeEach(() => {
        pressLetter("U に 8");
      });

      test("D を押しても札は移らず、D を選ぶこと", () => {
        pressLetter("D");

        const kept = countLetters("U に 8");
        const selected = getEquation()
          .getAllByRole("button", { pressed: true })
          .map((tile) => tile.getAttribute("aria-label"));

        expect(kept).toBe(2);
        expect(selected).toEqual(["D", "D", "D", "D"]);
      });
    });
  });

  describe("札を戻す例の場合", () => {
    beforeEach(() => {
      renderExample(returnOperationExample);
    });

    test("触る前は札の入った D の手がかりを枠だけにし、札の数字に指をかけないこと", () => {
      const hintTarget = readHintTarget();
      const hint = getLetter("D に 8").querySelector(
        "[data-how-to-play-press-hint]",
      );
      const pointer = hint?.querySelector(
        "[data-how-to-play-press-hint-pointer]",
      );

      expect(hintTarget).toBe("D に 8");
      expect(hint).not.toBeNull();
      expect(pointer).toBeNull();
    });

    test("D を押すと手がかりを空いた場所へ移すこと", () => {
      pressLetter("D に 8");

      const hint = readHintTarget();

      expect(hint).toBe("8 の札の場所");
    });

    test("D から札の並びへ運ぶと、札が並びへ戻ること", () => {
      dragByTouch(
        getLetter("D に 8"),
        getCardRow().getByRole("button", { name: "7 の札" }),
      );

      const filled = countLetters("D に 8");

      expect(filled).toBe(0);
    });

    describe("D を選んだ場合", () => {
      beforeEach(() => {
        pressLetter("D に 8");
      });

      test("空いた場所を押すと、札が並びへ戻り、本番と同じく戻す音を鳴らすこと", () => {
        pressCard("8 の札の場所");

        const filled = countLetters("D に 8");
        const returned = getCardRow().queryByRole("button", {
          name: "8 の札",
        });
        const sounds = listPlayedSounds();

        expect(filled).toBe(0);
        expect(returned).not.toBeNull();
        expect(sounds).toEqual(["returned"]);
      });
    });
  });

  describe("候補を書く・消す例の場合", () => {
    beforeEach(() => {
      renderExample(candidateOperationExample);
    });

    test("触る前は、オフのメモの切り替えに手がかりを付けること", () => {
      const pressed = getNotesToggle().getAttribute("aria-pressed");
      const hint = readHintTarget();

      expect(pressed).toBeNull();
      expect(hint).toBe("メモ");
    });

    test("メモをオンにすると、押した状態にして U に手がかりを移し、札を鉛筆の数字で描き、元に戻すボタンを押せるようにすること", () => {
      fireEvent.click(getNotesToggle());

      const pressed = getNotesToggle().getAttribute("aria-pressed");
      const hint = readHintTarget();
      const pencilCards = hasClassTokens(
        getFigures()[0]!,
        "border-dashed font-medium",
      );
      const resettable = isResetShown();

      expect(pressed).toBe("true");
      expect(hint).toBe("U");
      expect(pencilCards).toBe(true);
      expect(resettable).toBe(true);
    });
  });

  describe("候補を書く・消す例で、メモがオフのまま U を選んだ場合", () => {
    beforeEach(() => {
      renderExample(candidateOperationExample, {
        selection: selectLetter(candidateOperationExample, "U"),
      });
    });

    test("5 の札を押すと、候補を書かずに入ること", () => {
      pressCard("5 の札");

      const filled = countLetters("U に 5");

      expect(filled).toBe(2);
    });
  });

  describe("候補を書く・消す例で、メモをオンにして U を選んだ場合", () => {
    beforeEach(() => {
      renderExample(candidateOperationExample, {
        notesMode: true,
        selection: selectLetter(candidateOperationExample, "U"),
      });
    });

    test("5 の札を押すと、U の全部の場所に候補を書き、本番と同じく書く音を鳴らすこと", () => {
      pressCard("5 の札");

      const written = countLetters("U（候補 5）");
      const sounds = listPlayedSounds();

      expect(written).toBe(2);
      expect(sounds).toEqual(["written"]);
    });
  });

  describe("候補を書く・消す例で、メモをオンにして 5 の札を選んだ場合", () => {
    beforeEach(() => {
      renderExample(candidateOperationExample, {
        notesMode: true,
        selection: { kind: "card", digit: 5 },
      });
    });

    test("U に手がかりを付けること", () => {
      const hint = readHintTarget();

      expect(hint).toBe("U");
    });

    test("U を押すと候補を書くこと", () => {
      pressLetter("U");

      const written = countLetters("U（候補 5）");

      expect(written).toBe(2);
    });
  });

  describe("候補を書く・消す例で U に 5 の候補を書き、メモをオンにして U を選んだ場合", () => {
    const example: FukumenzanHowToPlayExample = {
      ...candidateOperationExample,
      candidates: { U: [5] },
    };

    beforeEach(() => {
      renderExample(example, {
        notesMode: true,
        selection: selectLetter(example, "U"),
      });
    });

    test("候補に書いた 5 の札を押すと、候補を消して札も入れず、本番と同じく消す音を鳴らすこと", () => {
      pressCard("5 の札（候補に書いた）");

      const written = countLetters("U（候補 5）");
      const filled = countLetters("U に 5");
      const sounds = listPlayedSounds();

      expect(written).toBe(0);
      expect(filled).toBe(0);
      expect(sounds).toEqual(["erased"]);
    });
  });

  describe("ほかの文字に入っている数字の候補を消す例の場合", () => {
    beforeEach(() => {
      renderExample(usedCandidateOperationExample);
    });

    test("U の全部の場所に 2 と 8 の候補を書き、D に入っている 8 を淡く描くこと", () => {
      const written = countLetters("U（候補 2 8）");
      const struck = getLetter("U（候補 2 8）").querySelector(
        '[data-fukumenzan-candidate="8"]',
      );

      expect(written).toBe(2);
      expect(struck?.hasAttribute("data-fukumenzan-used")).toBe(true);
    });
  });

  describe("ほかの文字に入っている数字の候補を消す例で、メモをオンにして U を選んだ場合", () => {
    beforeEach(() => {
      renderExample(usedCandidateOperationExample, {
        notesMode: true,
        selection: selectLetter(usedCandidateOperationExample, "U"),
      });
    });

    test("D に入っている 8 の点線の枠に手がかりを付けること", () => {
      const hint = readHintTarget();

      expect(hint).toBe("8 の札の場所（候補に書いた）");
    });

    test("8 の点線の枠を押すと、U の 8 の候補を消すこと", () => {
      pressCard("8 の札の場所（候補に書いた）");

      const written = countLetters("U（候補 2）");

      expect(written).toBe(2);
    });
  });

  describe("先頭の0のできる形の例で、足し算の線が出た姿の場合", () => {
    beforeEach(() => {
      renderExample({
        ...leadingZeroRuleExamples[0],
        placed: { ...leadingZeroRuleExamples[0].placed, E: 2, U: 9 },
      });
    });

    test("別のルールのわけを言うこと", () => {
      const caption = readVerdict();

      expect(caption).toBe("できる・足し算の合わない桁に赤い線が出ています");
    });
  });

  // 判定を添える例。できない形は手がかりを付けず札の並びも描かないので、札を空いた文字へ運んで触る。
  const verdictExamples = [
    {
      name: "先頭の0のできる形",
      example: leadingZeroRuleExamples[0],
      caption: "できる",
      hint: "9 の札",
      readsRuleMark: () => hasNoticeTile("D に 8"),
      ruleMarked: false,
      showsCards: true,
      movedFrom: "D に 8",
      movedTo: "E",
    },
    {
      name: "先頭の0のできない形",
      example: leadingZeroRuleExamples[1],
      caption: "できない・いちばん左が0",
      hint: null,
      readsRuleMark: () => hasNoticeTile("D に 0"),
      ruleMarked: true,
      showsCards: false,
      movedFrom: "D に 0",
      movedTo: "E",
    },
    {
      name: "足し算の合う形",
      example: sumRuleExamples[0],
      caption: "合う",
      hint: "7 の札",
      readsRuleMark: hasNoticeLine,
      ruleMarked: false,
      showsCards: true,
      movedFrom: "R に 9",
      movedTo: "M",
    },
    {
      name: "足し算の合わない形",
      example: sumRuleExamples[1],
      caption: "合わない・十の位が合わない",
      hint: null,
      readsRuleMark: hasNoticeLine,
      ruleMarked: true,
      showsCards: false,
      movedFrom: "R に 7",
      movedTo: "M",
    },
  ] as const;

  describe.each(verdictExamples)(
    "$name の例の場合",
    ({
      example,
      caption,
      hint,
      readsRuleMark,
      ruleMarked,
      showsCards,
      movedFrom,
      movedTo,
    }) => {
      beforeEach(() => {
        renderExample(example);
      });

      test("判定とわけを言い、ルールに反する所を本番と同じ印で描き、手を見せる例にだけ手がかりを付けること", () => {
        const shownCaption = readVerdict();
        const marked = readsRuleMark();
        const hintTarget = readHintTarget();

        expect(shownCaption).toBe(caption);
        expect(marked).toBe(ruleMarked);
        expect(hintTarget).toBe(hint);
      });

      test("手を見せる例にだけ札の並びを描き、触る前は元に戻すボタンを押せないこと", () => {
        const cardRow = within(getFigures()[0]!).queryByRole("group", {
          name: "札",
        });
        const resettable = isResetShown();

        expect(cardRow !== null).toBe(showsCards);
        expect(resettable).toBe(false);
      });

      test("札を空いた文字へ運ぶと、元に戻すボタンを押せるようにすること", () => {
        dragByTouch(getLetter(movedFrom), getLetter(movedTo));

        const resettable = isResetShown();

        expect(resettable).toBe(true);
      });

      test("クリアの演出と音を出さないこと", () => {
        const layeredSounds = vi.mocked(playLayeredSound).mock.calls.length;

        expect(animate).not.toHaveBeenCalled();
        expect(layeredSounds).toBe(0);
      });
    },
  );
});

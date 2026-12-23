import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { KOTOBA_ATE_SCORE_MAXIMUMS } from "@/games/kotoba-ate/score";
import { KotobaAteHowToPlayDialog } from "@/games/kotoba-ate/ui/KotobaAteHowToPlayDialog";
import { acceptedWordRuleExamples } from "@/games/kotoba-ate/ui/KotobaAteHowToPlayDialog/example-definitions";

const unacceptedWord = acceptedWordRuleExamples[1].draft;

vi.mock("@/games/kotoba-ate/problem/accepted-words-loader", () => ({
  loadKotobaAteAcceptedWords: () =>
    Promise.resolve({ has: (word: string) => word !== unacceptedWord }),
}));

function getFigure(caption: RegExp): HTMLElement {
  return screen.getByRole("figure", { name: caption, hidden: true });
}

function submitIn(figure: HTMLElement): void {
  fireEvent.click(
    within(figure).getByRole("button", { name: "決定", hidden: true }),
  );
}

function readShownLayer(figure: HTMLElement): string | undefined {
  return figure.querySelector(
    '[data-how-to-play-caption-layer][aria-hidden="false"]',
  )?.textContent as string | undefined;
}

afterEach(cleanup);

describe("KotobaAteHowToPlayDialog", () => {
  beforeEach(async () => {
    await act(async () => {
      render(<KotobaAteHowToPlayDialog open onClose={vi.fn()} />);
    });
  });

  test("最初の言葉の例で、入れた回数を自分で入れた言葉だけで数えること", () => {
    const figure = screen.getAllByRole("figure", {
      name: /6回のうち/,
      hidden: true,
    })[0]!;
    const before = readShownLayer(figure);
    submitIn(figure);

    const after = readShownLayer(figure);

    expect(before).toBe("6回のうち0回");
    expect(after).toBe("6回のうち1回");
  });

  test("最初の言葉をもう一度決定しても、入れた回数を数えないこと", () => {
    const figure = screen.getAllByRole("figure", {
      name: /6回のうち/,
      hidden: true,
    })[1]!;
    submitIn(figure);

    const count = readShownLayer(figure);

    expect(count).toBe("6回のうち0回");
    expect(within(figure).queryByText("もう入れた言葉")).not.toBeNull();
  });

  test("辞書に載っている言葉を決定すると、決定できたことに言い替えること", () => {
    const figure = getFigure(/辞書に載っている形/);
    const before = readShownLayer(figure);
    submitIn(figure);

    const after = readShownLayer(figure);

    expect(before).toBe("決定できる");
    expect(after).toBe("決定できた");
  });

  test("辞書に無い言葉を決定しても、決定できないことを言い続けること", () => {
    const figure = getFigure(/の形なら決定できる/);
    submitIn(figure);

    const verdict = readShownLayer(figure);

    expect(verdict).toBe("決定できない");
    expect(within(figure).queryByText("辞書に無い言葉")).not.toBeNull();
  });

  test("答えではないと分かっている言葉を決定すると、分かったことに言い替えること", () => {
    const figure = getFigure(/答えではない/);
    submitIn(figure);

    const finding = readShownLayer(figure);

    expect(finding).toBe("「し」と「ん」が入っていると分かった");
  });

  test("回数切れの図を、本番の知らせと操作で押せない図にすること", () => {
    const notice = screen
      .getAllByText("回数切れ")
      .find((element) => element.closest("[inert]") !== null);
    const figure = notice?.closest<HTMLElement>("[inert]");

    expect(figure).toBeDefined();
    expect(within(figure!).queryByText("リセット")).not.toBeNull();
    expect(within(figure!).queryByText("別の問題")).not.toBeNull();
  });

  test("採点の項目に満点を添えること", () => {
    const headings = [
      `効率 ${KOTOBA_ATE_SCORE_MAXIMUMS.efficiency}点`,
      `速さ ${KOTOBA_ATE_SCORE_MAXIMUMS.speed}点`,
    ].map((name) => screen.queryByRole("heading", { name, hidden: true }));

    expect(headings.every((heading) => heading !== null)).toBe(true);
  });
});

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";

import { useMake24Play } from "@/games/make-24/play/use-make-24-play";
import { createMake24ProblemIdentity } from "@/games/make-24/problem/problem";
import { Make24Play } from "@/games/make-24/ui/Make24Play";

const problem = { numbers: [1, 3, 4, 6] };
const pooled = {
  problem,
  identity: createMake24ProblemIdentity(problem),
  workload: {
    formStage: 5,
    averageFirstCalculationMisses: 15,
    writtenTokenCount: 9,
  },
} as const;

const buttonNames: Record<string, string> = {
  "−": "引く",
  "÷": "割る",
  "(": "かっこを開く",
  ")": "かっこを閉じる",
};

function PlayingMake24() {
  const play = useMake24Play("5", pooled);
  return (
    <Make24Play
      difficulty="5"
      progress={play.progress}
      elapsedMs={play.elapsedMs}
      result={null}
      recordFeedback={{ kind: "none" }}
      numbers={problem.numbers}
      formula={play.formula}
      pendingDigits={play.pendingDigits}
      evaluation={play.evaluation}
      operation={play.operation}
      onInput={play.write}
      canRestart={play.canRestart}
      onRestart={play.restart}
      onReplay={play.replay}
      onClearAnimationComplete={play.completeClearAnimation}
      onStartNewProblem={play.startNewProblem}
      onOpenGameHome={vi.fn()}
      onBackToAppHome={vi.fn()}
      onOpenHowToPlay={vi.fn()}
      renderSettingsDialog={() => null}
    />
  );
}

function press(text: string) {
  for (const part of text) {
    fireEvent.click(
      screen.getByRole("button", { name: buttonNames[part] ?? part }),
    );
  }
}

function pressKeys(keys: readonly string[]) {
  for (const key of keys) {
    fireEvent.keyDown(document.body, { key });
  }
}

function readPanel() {
  return screen.getByRole("region", { name: "式" }).textContent;
}

/** 直す所の印が付いた字。 */
function readFlaggedText() {
  return Array.from(
    document.querySelectorAll("[data-flawed]"),
    (element) => element.textContent,
  ).join("");
}

function getFormulaName() {
  return screen
    .getByRole("img", { name: /入力位置|書いていない/ })
    .getAttribute("aria-label");
}

afterEach(cleanup);

describe("Make24Play", () => {
  beforeEach(() => {
    render(
      <MemoryRouter>
        <PlayingMake24 />
      </MemoryRouter>,
    );
  });

  test("数が残っている間は、値を出さずに「= 24」を示すこと", () => {
    press("6÷(1−3");

    expect(readPanel()).toBe("6÷(1−3=24");
  });

  test("式に入れた数のボタンを使えなくすること", () => {
    press("6");

    expect(
      screen.getByRole("button", { name: "6" }).getAttribute("aria-disabled"),
    ).toBe("true");
  });

  test("4つの数がそろうと、足りない閉じかっこを補い、24でなければ値を添えること", () => {
    press("6−(1−3÷4");

    expect(readPanel()).toBe("6−(1−3÷4)≠24=4分の23234");
  });

  test("4つの数がそろっても式として読めなければ、直す所にだけ印を付けること", () => {
    press("(6÷1)−3÷4");
    pressKeys([...Array.from({ length: 7 }, () => "ArrowLeft"), ")"]);

    expect(readPanel()).toBe("(6)÷1)−3÷4=24");
    expect(readFlaggedText()).toBe(")");
  });

  test("0で割る式では、値を出さず、0になる割る数に印を付けること", () => {
    press("6÷(4−3−1");

    expect(readPanel()).toBe("6÷(4−3−1)≠24");
    expect(readFlaggedText()).toBe("(4−3−1)");
  });

  test("24になる式では、補ったかっこを含めて「= 24」のまま示すこと", () => {
    press("6÷(1−3÷4");

    expect(readPanel()).toBe("6÷(1−3÷4)=24");
  });

  test("キーで、式を書いて入力位置を動かして直せること", () => {
    pressKeys(["6", "/", "1", "-", "3", "ArrowLeft", "Backspace", "*"]);

    expect(readPanel()).toBe("6÷1×3=24");
  });

  test("式の欄の名前で、式と入力位置が分かること", () => {
    press("6÷(");
    pressKeys(["ArrowLeft"]);

    expect(getFormulaName()).toBe(
      "6 割る 開きかっこ、入力位置は割ると開きかっこの間。目標は24",
    );
  });

  test("読み上げの操作だけで、入力位置を動かして途中を直せること", () => {
    press("6÷");
    fireEvent.click(screen.getByRole("button", { name: "入力位置を左へ" }));
    fireEvent.click(screen.getByRole("button", { name: "入力位置を左へ" }));
    press("(");

    expect(readPanel()).toBe("(6÷=24");
  });

  const announcementCases = [
    ["数を入れる", "6", "6を入れた"],
    ["記号を替える", "6÷−", "引くに替えた"],
    ["つながらない字を押す", "÷", "ここには入れられない"],
    [
      "24以外の式を書き上げる",
      "6−(1−3÷4",
      "4を入れた。24ではない。いまの式は4分の23",
    ],
    ["0で割る式を書き上げる", "6÷(4−3−1", "1を入れた。0では割れない"],
    ["24の式を書き上げる", "6÷(1−3÷4", "24になった"],
  ] as const;

  test.each(announcementCases)(
    "%s と、読み上げで知らせること",
    (_, text, expected) => {
      press(text);

      expect(screen.getByRole("status").textContent).toBe(expected);
    },
  );

  test("消したことを、読み上げで知らせること", () => {
    press("6÷");
    fireEvent.click(screen.getByRole("button", { name: "1つ消す" }));

    expect(screen.getByRole("status").textContent).toBe("割るを消した");
  });
});

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";

import { useMake24FormulaPlay } from "@/games/make-24/play/use-make-24-formula-play";
import { createMake24ProblemIdentity } from "@/games/make-24/problem/problem";
import { Make24FormulaPlay } from "@/games/make-24/ui/Make24FormulaPlay";

const problem = { numbers: [1, 3, 4, 6] };
const pooled = {
  problem,
  identity: createMake24ProblemIdentity(problem),
  workload: { formStage: 5, averageFirstMoveMisses: 15 },
} as const;

const buttonNames: Record<string, string> = {
  "−": "引く",
  "÷": "割る",
  "(": "かっこを開く",
  ")": "かっこを閉じる",
};

function PlayingMake24Formula() {
  const play = useMake24FormulaPlay("5", pooled);
  return (
    <Make24FormulaPlay
      difficulty="5"
      progress={play.progress}
      elapsedMs={play.elapsedMs}
      result={null}
      recordFeedback={{ kind: "none" }}
      numbers={problem.numbers}
      formula={play.formula}
      pendingDigits={play.pendingDigits}
      evaluation={play.evaluation}
      refusal={play.refusal}
      onInsertToken={play.insertToken}
      onTypeDigit={play.typeDigit}
      onDeleteToken={play.deleteToken}
      onMoveCaret={play.moveCaret}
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

afterEach(cleanup);

describe("Make24FormulaPlay", () => {
  beforeEach(() => {
    render(
      <MemoryRouter>
        <PlayingMake24Formula />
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

    expect(readPanel()).toBe("6−(1−3÷4)≠24いまの式は4分の23234");
  });

  test("4つの数がそろっても式として読めなければ、理由を示すこと", () => {
    press("(6÷1)−3÷4");
    pressKeys([...Array.from({ length: 7 }, () => "ArrowLeft"), ")"]);

    expect(readPanel()).toContain("かっこが合っていない");
  });

  test("0で割る式では、割れないことを示すこと", () => {
    press("6÷(4−3−1");

    expect(readPanel()).toBe("6÷(4−3−1)≠240では割れない");
  });

  test("24になる式では、補ったかっこを含めて「= 24」のまま示すこと", () => {
    press("6÷(1−3÷4");

    expect(readPanel()).toBe("6÷(1−3÷4)=24");
  });

  test("キーで、式を書いて入力位置を動かして直せること", () => {
    pressKeys(["6", "/", "1", "-", "3", "ArrowLeft", "Backspace", "*"]);

    expect(readPanel()).toBe("6÷1×3=24");
  });
});

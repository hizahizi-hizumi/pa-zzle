import {
  type KotobaAteDraftInputState,
  rejectKotobaAteDraftInput,
} from "@/games/kotoba-ate/play/draft-input";
import {
  canInputExample,
  createTouchableExampleState,
  findExampleHint,
  isExampleChanged,
  pressExampleKey,
} from "@/games/kotoba-ate/ui/KotobaAteHowToPlayDialog/example-board";
import {
  acceptedWordRuleExamples,
  eraseOperationExample,
  fixOperationExample,
  howToPlayExamples,
  type KotobaAteHowToPlayExample,
  markRuleExample,
  openerRuleExample,
} from "@/games/kotoba-ate/ui/KotobaAteHowToPlayDialog/example-definitions";
import { kotobaAteKeyColumns } from "@/games/kotoba-ate/ui/keyboard/key-layout";

function pressSteps(
  example: KotobaAteHowToPlayExample,
  stepCount: number,
): KotobaAteDraftInputState {
  return example.steps
    .slice(0, stepCount)
    .reduce(
      (state, step, index) =>
        pressExampleKey(
          state,
          step,
          { has: (word) => example.acceptedWords.includes(word) },
          index,
        ),
      createTouchableExampleState(example),
    );
}

function listColumnKana(columns: readonly string[]): (string | null)[] {
  return kotobaAteKeyColumns
    .filter(([top]) => columns.includes(top ?? ""))
    .flat();
}

describe("findExampleHint", () => {
  test("どの例でも、手がかりどおりに押すと次のキーを示し、押し終えると消えること", () => {
    const hints = howToPlayExamples.map((example) =>
      Array.from({ length: example.steps.length + 1 }, (_, stepCount) =>
        findExampleHint(example, pressSteps(example, stepCount)),
      ),
    );

    expect(hints).toEqual(
      howToPlayExamples.map(({ steps }) => [...steps, null]),
    );
  });

  test("手がかりにするキーは、どれも例に出ているキーであること", () => {
    const missing = howToPlayExamples.flatMap(({ steps, actions, columns }) =>
      steps.filter((step) =>
        step.type === "kana"
          ? !listColumnKana(columns).includes(step.kana)
          : !actions.includes(step.type),
      ),
    );

    expect(missing).toEqual([]);
  });

  test("消した文字を入れ直して元の形に戻ると、また手がかりを示すこと", () => {
    const erased = pressSteps(eraseOperationExample, 1);
    const restored = pressExampleKey(
      erased,
      { type: "kana", kana: "う" },
      { has: () => true },
      1,
    );

    const hint = findExampleHint(eraseOperationExample, restored);

    expect(hint).toEqual({ type: "erase" });
  });
});

describe("辞書を読めずに決定できなかった場合", () => {
  const unavailable = rejectKotobaAteDraftInput(
    createTouchableExampleState(fixOperationExample),
    "dictionary-unavailable",
    1,
  );

  test("手がかりを次へ進めず、もう一度「決定」を示し、元に戻せること", () => {
    const hint = findExampleHint(fixOperationExample, unavailable);

    expect(hint).toEqual({ type: "submit" });
    expect(isExampleChanged(fixOperationExample, unavailable)).toBe(true);
  });
});

describe("isExampleChanged", () => {
  test("最初の形では変わっていないこと", () => {
    const changed = howToPlayExamples.filter((example) =>
      isExampleChanged(example, createTouchableExampleState(example)),
    );

    expect(changed).toEqual([]);
  });

  test("弾かれて文字が変わらないときも、変わったことにすること", () => {
    const rejectedExample = acceptedWordRuleExamples[1];

    const changed = isExampleChanged(
      rejectedExample,
      pressSteps(rejectedExample, 1),
    );

    expect(changed).toBe(true);
  });
});

describe("canInputExample", () => {
  test("例に出している行が埋まると、続けて入れられないこと", () => {
    const canInput = canInputExample(
      markRuleExample,
      pressSteps(markRuleExample, 1),
    );

    expect(canInput).toBe(false);
  });

  test("次の行が残っていると、続けて入れられること", () => {
    const canInput = canInputExample(
      openerRuleExample,
      pressSteps(openerRuleExample, 1),
    );

    expect(canInput).toBe(true);
  });
});

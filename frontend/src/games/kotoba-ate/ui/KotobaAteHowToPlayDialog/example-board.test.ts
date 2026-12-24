import {
  type KotobaAteDraftInputState,
  rejectKotobaAteDraftInput,
} from "@/games/kotoba-ate/play/draft-input";
import { kotobaAteSlotIndexes } from "@/games/kotoba-ate/puzzle/draft";
import {
  listKotobaAteMarkedWords,
  listKotobaAteUnlocatedKana,
} from "@/games/kotoba-ate/puzzle/rules";
import {
  canInputExample,
  createTouchableExampleState,
  findExampleHint,
  isExampleChanged,
  performExampleStep,
} from "@/games/kotoba-ate/ui/KotobaAteHowToPlayDialog/example-board";
import {
  acceptedWordRuleExamples,
  eraseOperationExample,
  fixOperationExample,
  howToPlayExamples,
  type KotobaAteExampleStep,
  type KotobaAteHowToPlayExample,
  markRuleExample,
  openerRuleExample,
  typeOperationExample,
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
        performExampleStep(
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

function canPress(
  { problem, actions, columns }: KotobaAteHowToPlayExample,
  step: KotobaAteExampleStep,
): boolean {
  switch (step.type) {
    case "slot":
      return kotobaAteSlotIndexes.includes(step.index);
    case "unlocatedKana":
      return listKotobaAteUnlocatedKana(
        listKotobaAteMarkedWords(problem, { guesses: [] }),
      ).includes(step.kana);
    case "kana":
      return listColumnKana(columns).includes(step.kana);
    case "changeForm":
    case "erase":
    case "submit":
      return actions.includes(step.type);
  }
}

describe("findExampleHint", () => {
  const erasedKanaRestored = performExampleStep(
    pressSteps(eraseOperationExample, 1),
    { type: "kana", kana: "う" },
    { has: () => true },
    1,
  );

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

  test("手がかりにする手は、どれも例の中で押せること", () => {
    const missing = howToPlayExamples.flatMap((example) =>
      example.steps.filter((step) => !canPress(example, step)),
    );

    expect(missing).toEqual([]);
  });

  test("消した文字を入れ直して元の形に戻ると、また手がかりを示すこと", () => {
    const hint = findExampleHint(eraseOperationExample, erasedKanaRestored);

    expect(hint).toEqual({ type: "erase" });
  });
});

describe("示した場所でない場所を選んでいる場合", () => {
  const chosen = performExampleStep(
    createTouchableExampleState(typeOperationExample),
    { type: "slot", index: 2 },
    { has: () => true },
    1,
  );

  test("手がかりを出さず、例が変わったことにすること", () => {
    const hint = findExampleHint(typeOperationExample, chosen);
    const changed = isExampleChanged(typeOperationExample, chosen);

    expect(hint).toBeNull();
    expect(changed).toBe(true);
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
    const changed = isExampleChanged(fixOperationExample, unavailable);

    expect(hint).toEqual({ type: "submit" });
    expect(changed).toBe(true);
  });
});

describe("isExampleChanged", () => {
  const initialExamples = howToPlayExamples.map((example) => ({
    example,
    state: createTouchableExampleState(example),
  }));
  const [, rejectedExample] = acceptedWordRuleExamples;
  const rejected = pressSteps(rejectedExample, 1);

  test("最初の形では変わっていないこと", () => {
    const changed = initialExamples.filter(({ example, state }) =>
      isExampleChanged(example, state),
    );

    expect(changed).toEqual([]);
  });

  test("弾かれて文字が変わらないときも、変わったことにすること", () => {
    const changed = isExampleChanged(rejectedExample, rejected);

    expect(changed).toBe(true);
  });
});

describe("canInputExample", () => {
  const limitReached = pressSteps(markRuleExample, 1);
  const nextWordLeft = pressSteps(openerRuleExample, 1);

  test("例に出している行が埋まると、続けて入れられないこと", () => {
    const canInput = canInputExample(markRuleExample, limitReached);

    expect(canInput).toBe(false);
  });

  test("次の行が残っていると、続けて入れられること", () => {
    const canInput = canInputExample(openerRuleExample, nextWordLeft);

    expect(canInput).toBe(true);
  });
});

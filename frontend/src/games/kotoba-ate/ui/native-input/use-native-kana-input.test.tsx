import {
  cleanup,
  createEvent,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { useRef, useState } from "react";
import { useNativeKanaInput } from "@/games/kotoba-ate/ui/native-input/use-native-kana-input";

const onSubmit = vi.fn();

function Harness({
  accepts,
  rejected,
}: {
  accepts: boolean;
  rejected: string;
}) {
  const fieldRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState(rejected);
  const { fieldProps, pending } = useNativeKanaInput({
    fieldRef,
    draft,
    draftReplaceable: rejected !== "" && draft === rejected,
    disabled: false,
    onPrepareForKana: () =>
      setDraft((current) => (current === rejected ? "" : current)),
    onAppendKana: (kana) => setDraft((current) => (current + kana).slice(0, 4)),
    onEraseKana: () => setDraft((current) => current.slice(0, -1)),
    onSubmit() {
      onSubmit(draft);
      if (accepts) {
        setDraft("");
      }
    },
  });
  return (
    <>
      <input ref={fieldRef} defaultValue={rejected} {...fieldProps} />
      <output>{`${draft}|${pending}`}</output>
    </>
  );
}

function getField(): HTMLInputElement {
  return screen.getByRole("textbox");
}

function input(value: string, isComposing: boolean): void {
  const field = getField();
  Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value",
  )!.set!.call(field, value);
  const event = createEvent.input(field);
  Object.defineProperty(event, "isComposing", { value: isComposing });
  fireEvent(field, event);
}

function compose(...values: readonly string[]): void {
  fireEvent.compositionStart(getField());
  for (const value of values) {
    input(value, true);
  }
}

function readDraft(): string {
  return screen.getByRole("status").textContent;
}

beforeEach(() => onSubmit.mockClear());
afterEach(cleanup);

describe("useNativeKanaInput", () => {
  describe("何も入れていない場合", () => {
    beforeEach(() => {
      render(<Harness accepts rejected="" />);
    });

    test("変換の途中でも映し、漢字の候補に変わっても最後のひらがなを残すこと", () => {
      compose("か", "が", "かみ", "かみなり", "雷");

      const draft = readDraft();

      expect(draft).toBe("かみなり|");
    });

    test("漢字で確定した後も、1文字ずつ消せること", () => {
      compose("かみなり", "雷");
      fireEvent.compositionEnd(getField());
      const confirmed = getField().value;
      input("かみな", false);

      const draft = readDraft();

      expect(confirmed).toBe("かみなり");
      expect(draft).toBe("かみな|");
    });

    test("変換を確定する Enter では決定せず、次の Enter で決定すること", () => {
      compose("かみなり");
      fireEvent.keyDown(getField(), { key: "Enter", isComposing: true });
      fireEvent.compositionEnd(getField());
      fireEvent.keyDown(getField(), { key: "Enter", keyCode: 229 });
      const callsWhileConfirming = onSubmit.mock.calls.length;
      fireEvent.keyDown(getField(), { key: "Enter", keyCode: 13 });

      expect(callsWhileConfirming).toBe(0);
      expect(onSubmit.mock.calls).toEqual([["かみなり"]]);
      expect(getField().value).toBe("");
    });

    test("4文字を超えた分は入れず、確定すると入力欄からも除くこと", () => {
      compose("かみなりぐも");
      fireEvent.compositionEnd(getField());

      const draft = readDraft();

      expect(draft).toBe("かみなり|");
      expect(getField().value).toBe("かみなり");
    });
  });

  describe("変換の途中のまま決定し、端末が変換を続けた場合", () => {
    beforeEach(() => {
      render(<Harness accepts rejected="" />);
      compose("かみなり");
      fireEvent.keyDown(getField(), { key: "Enter", keyCode: 13 });
    });

    test("決定した言葉を読み飛ばし、続きだけを次の言葉にすること", () => {
      input("かみなりた", true);

      const draft = readDraft();

      expect(draft).toBe("た|");
    });

    test("端末が変換をやめていれば、打った文字をそのまま次の言葉にすること", () => {
      input("か", true);

      const draft = readDraft();

      expect(draft).toBe("か|");
    });
  });

  describe("使えない言葉が残っている場合", () => {
    beforeEach(() => {
      render(<Harness accepts={false} rejected="かみなな" />);
    });

    test("続けて打つと、新しい言葉を始めること", () => {
      compose("かみななた", "かみななたい");

      const draft = readDraft();

      expect(draft).toBe("たい|");
    });

    test("消すと、最後の文字だけを直せること", () => {
      input("かみな", false);

      const draft = readDraft();

      expect(draft).toBe("かみな|");
    });
  });
});

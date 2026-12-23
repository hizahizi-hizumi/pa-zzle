import {
  type CompositionEvent,
  type FormEvent,
  type KeyboardEvent,
  type RefObject,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import { finishKotobaAteRomaji } from "@/games/kotoba-ate/puzzle/romaji";
import { KOTOBA_ATE_WORD_LENGTH } from "@/games/kotoba-ate/puzzle/word";
import { readNativeText } from "@/games/kotoba-ate/ui/native-input/native-text";

type NativeKanaInputOptions = {
  fieldRef: RefObject<HTMLInputElement | null>;
  draft: string;
  draftReplaceable: boolean;
  disabled: boolean;
  onPrepareForKana: () => void;
  onAppendKana: (kana: string) => void;
  onEraseKana: () => void;
  onSubmit: () => void;
};

export type NativeKanaInput = {
  pending: string;
  submit: () => void;
  fieldProps: {
    onInput: (event: FormEvent<HTMLInputElement>) => void;
    onCompositionStart: () => void;
    onCompositionEnd: (event: CompositionEvent<HTMLInputElement>) => void;
    onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void;
  };
};

// Safari は変換を確定する Enter を、変換が終わった後の keydown として keyCode 229 で送る。
const COMPOSING_KEY_CODE = 229;

function countSharedKana(left: string, right: string): number {
  let count = 0;
  while (count < left.length && left[count] === right[count]) {
    count += 1;
  }
  return count;
}

/** 端末のキーボードの入力欄を、変換の途中でも、入力中の言葉に映す。 */
export function useNativeKanaInput({
  fieldRef,
  draft,
  draftReplaceable,
  disabled,
  onPrepareForKana,
  onAppendKana,
  onEraseKana,
  onSubmit,
}: NativeKanaInputOptions): NativeKanaInput {
  const [pending, setPending] = useState("");
  const composingRef = useRef(false);
  // 変換の途中の入力欄は書き換えられないので、もう使わない文字は、先頭から読み飛ばす。
  const skippedRef = useRef("");
  const reflectedKanaRef = useRef(draft);

  function writeField(text: string) {
    const field = fieldRef.current;
    if (field && field.value !== text) {
      field.value = text;
    }
    skippedRef.current = "";
  }

  function reflectKana(kana: string) {
    const keptLength = countSharedKana(draft, kana);
    for (let count = draft.length; count > keptLength; count -= 1) {
      onEraseKana();
    }
    if (kana.length > keptLength) {
      onAppendKana(kana.slice(keptLength));
    }
    reflectedKanaRef.current = kana;
  }

  function readField(fieldText: string, composing: boolean) {
    if (disabled) {
      writeField("");
      return;
    }
    if (!fieldText.startsWith(skippedRef.current)) {
      skippedRef.current = "";
    }
    const text = fieldText.slice(skippedRef.current.length);
    const reading = readNativeText(text, composing);
    if (reading === null) {
      if (!composing) {
        writeField(draft);
      }
      return;
    }
    const { pending: letters } = reading;
    let { kana } = reading;
    if (
      draftReplaceable &&
      kana.startsWith(draft) &&
      kana.length + letters.length > draft.length
    ) {
      onPrepareForKana();
      skippedRef.current += text.slice(0, draft.length);
      kana = kana.slice(draft.length);
      onAppendKana(kana);
      reflectedKanaRef.current = kana;
    } else {
      const overflows =
        kana.length + (letters === "" ? 0 : 1) > KOTOBA_ATE_WORD_LENGTH;
      kana = kana.slice(0, KOTOBA_ATE_WORD_LENGTH);
      reflectKana(kana);
      if (overflows) {
        onPrepareForKana();
      }
    }
    const shownLetters = kana.length < KOTOBA_ATE_WORD_LENGTH ? letters : "";
    setPending(shownLetters);
    if (!composing) {
      writeField(kana + shownLetters);
    }
  }

  const followDraft = useEffectEvent(function followDraft() {
    if (draft === reflectedKanaRef.current) {
      return;
    }
    reflectedKanaRef.current = draft;
    setPending("");
    const unfinishedText = composingRef.current
      ? (fieldRef.current?.value ?? "")
      : "";
    composingRef.current = false;
    writeField(draft);
    // 書き換えても端末が変換を続けたときは、決定した言葉の後ろに次の文字が付いてくる。
    skippedRef.current = unfinishedText;
  });

  // biome-ignore lint/correctness/useExhaustiveDependencies: 決定やリセットで言葉が変わったことを、入力欄に映す合図に使う
  useEffect(() => {
    followDraft();
  }, [draft]);

  function submit() {
    const kana = finishKotobaAteRomaji(pending);
    if (kana !== "") {
      onAppendKana(kana);
      setPending("");
    }
    onSubmit();
  }

  return {
    pending,
    submit,
    fieldProps: {
      onInput(event) {
        const { isComposing } = event.nativeEvent as InputEvent;
        readField(
          event.currentTarget.value,
          composingRef.current || isComposing,
        );
      },
      onCompositionStart() {
        composingRef.current = true;
      },
      onCompositionEnd(event) {
        composingRef.current = false;
        readField(event.currentTarget.value, false);
      },
      onKeyDown(event) {
        if (event.key !== "Enter") {
          return;
        }
        const confirming =
          event.nativeEvent.isComposing || event.keyCode === COMPOSING_KEY_CODE;
        if (!confirming && !event.repeat && !disabled) {
          event.preventDefault();
          submit();
        }
      },
    },
  };
}

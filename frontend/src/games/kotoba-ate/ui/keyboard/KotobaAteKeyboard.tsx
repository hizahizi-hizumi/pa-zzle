import type { KotobaAteKana } from "@/games/kotoba-ate/puzzle/kana";
import type { KotobaAteMark } from "@/games/kotoba-ate/puzzle/rules";
import { ActionKey } from "@/games/kotoba-ate/ui/keyboard/KotobaAteKeyboard/ActionKey";
import { KanaKey } from "@/games/kotoba-ate/ui/keyboard/KotobaAteKeyboard/KanaKey";
import { KOTOBA_ATE_KEY_LABELS } from "@/games/kotoba-ate/ui/keyboard/key-labels";
import { kotobaAteKeyColumns } from "@/games/kotoba-ate/ui/keyboard/key-layout";
import {
  createTouchDownHandlers,
  useReleaseHandlers,
} from "@/games/kotoba-ate/ui/keyboard/key-press";

type KotobaAteKeyboardProps = {
  kanaMarks: ReadonlyMap<KotobaAteKana, KotobaAteMark>;
  disabled: boolean;
  submitReady: boolean;
  onPressKana: (kana: KotobaAteKana) => void;
  onChangeForm: () => void;
  onErase: () => void;
  onSubmit: () => void;
};

export function KotobaAteKeyboard({
  kanaMarks,
  disabled,
  submitReady,
  onPressKana,
  onChangeForm,
  onErase,
  onSubmit,
}: KotobaAteKeyboardProps) {
  const submitHandlers = useReleaseHandlers(onSubmit);
  return (
    <div
      role="group"
      aria-label="文字のキー"
      className="grid w-full gap-2 [--action-height:2.75rem] [--key-height:2.5rem] [@media(max-height:600px)]:[--action-height:2.25rem] [@media(max-height:600px)]:[--key-height:2rem]"
    >
      <div className="grid grid-cols-10 gap-1">
        {kotobaAteKeyColumns.map((column) => (
          <div
            key={column[0]}
            className="grid grid-rows-[repeat(5,var(--key-height))] gap-1"
          >
            {column.map((kana, row) =>
              kana === null ? null : (
                <div key={kana} className="grid" style={{ gridRow: row + 1 }}>
                  <KanaKey
                    kana={kana}
                    kanaMarks={kanaMarks}
                    disabled={disabled}
                    onPress={onPressKana}
                  />
                </div>
              ),
            )}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-[1fr_1fr_1.5fr] gap-2">
        <ActionKey
          label={KOTOBA_ATE_KEY_LABELS.changeForm}
          tone="edit"
          disabled={disabled}
          handlers={createTouchDownHandlers(onChangeForm)}
        >
          {KOTOBA_ATE_KEY_LABELS.changeForm}
        </ActionKey>
        <ActionKey
          label={KOTOBA_ATE_KEY_LABELS.erase}
          tone="edit"
          disabled={disabled}
          handlers={createTouchDownHandlers(onErase)}
        >
          {KOTOBA_ATE_KEY_LABELS.erase}
        </ActionKey>
        <ActionKey
          label={KOTOBA_ATE_KEY_LABELS.submit}
          tone={submitReady ? "submit-ready" : "submit"}
          disabled={disabled}
          handlers={submitHandlers}
        >
          {KOTOBA_ATE_KEY_LABELS.submit}
        </ActionKey>
      </div>
    </div>
  );
}

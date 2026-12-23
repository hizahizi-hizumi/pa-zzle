import type { KotobaAteKana } from "@/games/kotoba-ate/puzzle/kana";
import type { KotobaAteMark } from "@/games/kotoba-ate/puzzle/rules";
import { KOTOBA_ATE_WORD_LENGTH } from "@/games/kotoba-ate/puzzle/word";
import { ActionKey } from "@/games/kotoba-ate/ui/keyboard/KotobaAteKeyboard/ActionKey";
import { ChangeFormKey } from "@/games/kotoba-ate/ui/keyboard/KotobaAteKeyboard/ChangeFormKey";
import { EndedKeys } from "@/games/kotoba-ate/ui/keyboard/KotobaAteKeyboard/EndedKeys";
import { KanaKey } from "@/games/kotoba-ate/ui/keyboard/KotobaAteKeyboard/KanaKey";
import { KOTOBA_ATE_KEY_LABELS } from "@/games/kotoba-ate/ui/keyboard/key-labels";
import { kotobaAteKeyColumns } from "@/games/kotoba-ate/ui/keyboard/key-layout";
import {
  useReleaseHandlers,
  useRepeatingTouchHandlers,
} from "@/games/kotoba-ate/ui/keyboard/key-press";
import { cn } from "@/lib/utils";

type KotobaAteKeyboardProps = {
  kanaMarks: ReadonlyMap<KotobaAteKana, KotobaAteMark>;
  draft: string;
  interactionDisabled: boolean;
  ended: boolean;
  onPressKana: (kana: KotobaAteKana) => void;
  onChangeForm: () => void;
  onErase: () => void;
  onSubmit: () => void;
  onReplay: () => void;
  onStartNewProblem: () => void;
};

export function KotobaAteKeyboard({
  kanaMarks,
  draft,
  interactionDisabled,
  ended,
  onPressKana,
  onChangeForm,
  onErase,
  onSubmit,
  onReplay,
  onStartNewProblem,
}: KotobaAteKeyboardProps) {
  const eraseHandlers = useRepeatingTouchHandlers(onErase);
  const submitHandlers = useReleaseHandlers(onSubmit);
  return (
    <div
      role="group"
      aria-label="文字のキー"
      className="grid w-full gap-2 [--action-height:2.75rem] [--key-height:2.5rem] [@media(max-height:600px)]:[--action-height:2.25rem] [@media(max-height:600px)]:[--key-height:2rem]"
    >
      <div className={cn("grid grid-cols-10 gap-1", ended && "opacity-60")}>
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
                    disabled={interactionDisabled}
                    onPress={onPressKana}
                  />
                </div>
              ),
            )}
          </div>
        ))}
      </div>
      {ended ? (
        <EndedKeys onReplay={onReplay} onStartNewProblem={onStartNewProblem} />
      ) : (
        <div className="grid grid-cols-[1fr_1fr_1.5fr] gap-2">
          <ChangeFormKey
            lastKana={draft.at(-1)}
            disabled={interactionDisabled}
            onPress={onChangeForm}
          />
          <ActionKey
            tone="edit"
            disabled={interactionDisabled}
            handlers={eraseHandlers}
          >
            {KOTOBA_ATE_KEY_LABELS.erase}
          </ActionKey>
          <ActionKey
            tone={
              draft.length === KOTOBA_ATE_WORD_LENGTH
                ? "submit-ready"
                : "submit"
            }
            disabled={interactionDisabled}
            handlers={submitHandlers}
          >
            {KOTOBA_ATE_KEY_LABELS.submit}
          </ActionKey>
        </div>
      )}
    </div>
  );
}

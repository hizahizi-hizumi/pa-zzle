import type { CSSProperties, ReactNode } from "react";
import type { KotobaAteKana } from "@/games/kotoba-ate/puzzle/kana";
import type { KotobaAteMark } from "@/games/kotoba-ate/puzzle/rules";
import { ActionKey } from "@/games/kotoba-ate/ui/keyboard/KotobaAteKeyboard/ActionKey";
import { ChangeFormKey } from "@/games/kotoba-ate/ui/keyboard/KotobaAteKeyboard/ChangeFormKey";
import { EndedKeys } from "@/games/kotoba-ate/ui/keyboard/KotobaAteKeyboard/EndedKeys";
import { KanaKey } from "@/games/kotoba-ate/ui/keyboard/KotobaAteKeyboard/KanaKey";
import {
  KOTOBA_ATE_KEY_LABELS,
  type KotobaAteActionKeyName,
} from "@/games/kotoba-ate/ui/keyboard/key-labels";
import { kotobaAteKeyColumns } from "@/games/kotoba-ate/ui/keyboard/key-layout";
import {
  type KeyPressTiming,
  useReleaseHandlers,
  useRepeatingHandlers,
} from "@/games/kotoba-ate/ui/keyboard/key-press";
import { cn } from "@/lib/utils";

export type KotobaAteKey =
  | { type: "kana"; kana: KotobaAteKana }
  | { type: KotobaAteActionKeyName };

export type KotobaAteKeyboardFigure = {
  /** 出す列の、いちばん上の文字。 */
  columns: readonly KotobaAteKana[];
  actions: readonly KotobaAteActionKeyName[];
  hints: readonly { key: KotobaAteKey; content: ReactNode }[];
  /** 遊び方は指で送って読むので、送り始めた指で文字を入れないよう、離した時に受ける。 */
  pressTiming?: KeyPressTiming;
  /** 今は使わないので、押せそうに見せないキー。 */
  idleActions?: readonly KotobaAteActionKeyName[];
  size?: { keyHeight: string; actionHeight: string };
};

type KotobaAteKeyboardProps = {
  kanaMarks: ReadonlyMap<KotobaAteKana, KotobaAteMark>;
  draft: string;
  /** 「消す」で消せる文字があるか。 */
  erasable: boolean;
  /** 「決定」を押せば、文字の足りた言葉になるか。 */
  complete: boolean;
  interactionDisabled: boolean;
  ended: boolean;
  onPressKana: (kana: KotobaAteKana) => void;
  onChangeForm: () => void;
  onErase: () => void;
  onSubmit: () => void;
  onReplay: () => void;
  onStartNewProblem: () => void;
  figure?: KotobaAteKeyboardFigure;
};

const actionKeyNames = Object.keys(
  KOTOBA_ATE_KEY_LABELS,
) as KotobaAteActionKeyName[];

// 一部のキーだけを出すときも、1つずつの幅を全部並べたときと同じにする。
const kanaColumnWidth = `calc((100% - ${kotobaAteKeyColumns.length - 1} * 0.25rem) / ${kotobaAteKeyColumns.length})`;
const actionWidths = {
  changeForm: "calc((100% - 1rem) / 3.5)",
  erase: "calc((100% - 1rem) / 3.5)",
  submit: "calc((100% - 1rem) * 1.5 / 3.5)",
} as const satisfies Record<KotobaAteActionKeyName, string>;

export function KotobaAteKeyboard({
  kanaMarks,
  draft,
  erasable,
  complete,
  interactionDisabled,
  ended,
  onPressKana,
  onChangeForm,
  onErase,
  onSubmit,
  onReplay,
  onStartNewProblem,
  figure,
}: KotobaAteKeyboardProps) {
  const pressTiming = figure?.pressTiming ?? "touch";
  const eraseHandlers = useRepeatingHandlers(onErase, pressTiming);
  const submitHandlers = useReleaseHandlers(onSubmit);
  const columns =
    figure === undefined
      ? kotobaAteKeyColumns
      : kotobaAteKeyColumns.filter(
          ([top]) => top != null && figure.columns.includes(top),
        );
  const actions = figure?.actions ?? actionKeyNames;

  function renderHint(matches: (key: KotobaAteKey) => boolean) {
    return figure?.hints.find(({ key }) => matches(key))?.content ?? null;
  }

  function renderActionKey(name: KotobaAteActionKeyName) {
    const overlay = renderHint(({ type }) => type === name);
    const idle = figure?.idleActions?.includes(name) ?? false;
    switch (name) {
      case "changeForm":
        return (
          <ChangeFormKey
            key={name}
            lastKana={draft.at(-1)}
            idle={idle}
            disabled={interactionDisabled}
            onPress={onChangeForm}
            pressTiming={pressTiming}
            overlay={overlay}
          />
        );
      case "erase":
        return (
          <ActionKey
            key={name}
            tone={idle || !erasable ? "edit-idle" : "edit"}
            disabled={interactionDisabled}
            handlers={eraseHandlers}
            overlay={overlay}
          >
            {KOTOBA_ATE_KEY_LABELS.erase}
          </ActionKey>
        );
      case "submit":
        return (
          <ActionKey
            key={name}
            tone={complete ? "submit-ready" : "submit"}
            disabled={interactionDisabled}
            handlers={submitHandlers}
            overlay={overlay}
          >
            {KOTOBA_ATE_KEY_LABELS.submit}
          </ActionKey>
        );
    }
  }

  return (
    <div
      role="group"
      aria-label="文字のキー"
      style={
        figure?.size === undefined
          ? undefined
          : ({
              "--key-height": figure.size.keyHeight,
              "--action-height": figure.size.actionHeight,
            } as CSSProperties)
      }
      className={cn(
        "grid w-full gap-2 [--action-height:2.75rem] [--key-height:2.5rem] [--key-text:1rem] [@media(max-height:600px)]:[--action-height:2.25rem] [@media(max-height:600px)]:[--key-height:2rem]",
        figure === undefined &&
          "lg:landscape:[--action-height:3.5rem] lg:landscape:[--key-height:3.25rem] lg:landscape:[--key-text:1.1875rem] 2xl:landscape:[--action-height:4.5rem] 2xl:landscape:[--key-height:4.25rem] 2xl:landscape:[--key-text:1.5rem]",
      )}
    >
      {columns.length === 0 ? null : (
        <div
          className={cn("grid justify-center gap-1", ended && "opacity-60")}
          style={{
            gridTemplateColumns: `repeat(${columns.length}, ${kanaColumnWidth})`,
          }}
        >
          {columns.map((column) => (
            <div
              key={column[0]}
              className="grid grid-rows-[repeat(5,var(--key-height))] gap-1"
            >
              {column.map((kana, row) =>
                kana === null ? null : (
                  <div
                    key={kana}
                    className="relative grid rounded-[4px]"
                    style={{ gridRow: row + 1 }}
                  >
                    <KanaKey
                      kana={kana}
                      kanaMarks={kanaMarks}
                      disabled={interactionDisabled}
                      onPress={onPressKana}
                      pressTiming={pressTiming}
                    />
                    {renderHint(
                      (key) => key.type === "kana" && key.kana === kana,
                    )}
                  </div>
                ),
              )}
            </div>
          ))}
        </div>
      )}
      {ended ? (
        <EndedKeys onReplay={onReplay} onStartNewProblem={onStartNewProblem} />
      ) : actions.length === 0 ? null : (
        <div
          className="grid justify-center gap-2"
          style={{
            gridTemplateColumns: actions
              .map((name) => actionWidths[name])
              .join(" "),
          }}
        >
          {actions.map(renderActionKey)}
        </div>
      )}
    </div>
  );
}

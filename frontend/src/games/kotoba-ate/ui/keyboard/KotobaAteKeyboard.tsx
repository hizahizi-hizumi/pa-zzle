import type { CSSProperties, ReactNode } from "react";
import type { KotobaAteKana } from "@/games/kotoba-ate/puzzle/kana";
import type { KotobaAteMark } from "@/games/kotoba-ate/puzzle/rules";
import {
  clearedSurroundingsClassName,
  markClearPart,
} from "@/games/kotoba-ate/ui/board/clear/clear-parts";
import { ActionKey } from "@/games/kotoba-ate/ui/keyboard/KotobaAteKeyboard/ActionKey";
import { ChangeFormKey } from "@/games/kotoba-ate/ui/keyboard/KotobaAteKeyboard/ChangeFormKey";
import { EndedKeys } from "@/games/kotoba-ate/ui/keyboard/KotobaAteKeyboard/EndedKeys";
import { EraseKey } from "@/games/kotoba-ate/ui/keyboard/KotobaAteKeyboard/EraseKey";
import {
  KanaRowPicker,
  type KanaRowPickerHint,
} from "@/games/kotoba-ate/ui/keyboard/KotobaAteKeyboard/KanaRowPicker";
import { KanaTable } from "@/games/kotoba-ate/ui/keyboard/KotobaAteKeyboard/KanaTable";
import {
  KOTOBA_ATE_KEY_LABELS,
  type KotobaAteActionKeyName,
} from "@/games/kotoba-ate/ui/keyboard/key-labels";
import {
  type KotobaAteRowSelection,
  kotobaAteKeyColumns,
} from "@/games/kotoba-ate/ui/keyboard/key-layout";
import {
  type KeyPressTiming,
  useReleaseHandlers,
} from "@/games/kotoba-ate/ui/keyboard/key-press";
import { useWideScreen } from "@/games/kotoba-ate/ui/keyboard/use-wide-screen";
import { cn } from "@/lib/utils";

export type KotobaAteKey =
  | { type: "kana"; kana: KotobaAteKana }
  | { type: KotobaAteActionKeyName };

export type KotobaAteKeyHint = {
  /** 押すと次へ進むキー。 */
  key: KotobaAteKey;
  /** 選ばせるときに、答えと一緒に示すキー。 */
  choices?: readonly KotobaAteKey[];
  content: ReactNode;
};

export type KotobaAteKeyboardFigure = {
  /** 広い画面で出す列の、いちばん上の文字。空なら、どの画面でも文字のキーを出さない。 */
  columns: readonly KotobaAteKana[];
  actions: readonly KotobaAteActionKeyName[];
  hint: KotobaAteKeyHint | null;
  /** 遊び方は指で送って読むので、送り始めた指で文字を入れないよう、離した時に受ける。 */
  pressTiming?: KeyPressTiming;
  /** 今は使わないので、押せそうに見せないキー。 */
  idleActions?: readonly KotobaAteActionKeyName[];
  size?: { keyHeight: string; actionHeight: string; keyText: string };
};

type KotobaAteKeyboardProps = {
  kanaMarks: ReadonlyMap<KotobaAteKana, KotobaAteMark>;
  /** 「゛゜小」が効く文字。 */
  changeableKana: KotobaAteKana | null;
  rowSelection: KotobaAteRowSelection;
  /** 「消す」で消せる文字があるか。 */
  erasable: boolean;
  guessesLeft: number;
  /** 「決定」を押せば、文字の足りた言葉になるか。 */
  complete: boolean;
  interactionDisabled: boolean;
  ended: boolean;
  /** 当てた言葉だけを残すために、キーを引かせる。 */
  cleared: boolean;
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

const actionWidths = {
  changeForm: "calc((100% - 2 * var(--spacing-play-groups)) * 93 / 321)",
  erase: "calc((100% - 2 * var(--spacing-play-groups)) * 93 / 321)",
  submit: "calc((100% - 2 * var(--spacing-play-groups)) * 135 / 321)",
} as const satisfies Record<KotobaAteActionKeyName, string>;

function isSameKey(left: KotobaAteKey, right: KotobaAteKey): boolean {
  return left.type === "kana"
    ? right.type === "kana" && left.kana === right.kana
    : left.type === right.type;
}

function toRowPickerHint(
  hint: KotobaAteKeyHint | null,
): KanaRowPickerHint | null {
  if (hint?.key.type !== "kana") {
    return null;
  }
  return {
    answer: hint.key.kana,
    choices: (hint.choices ?? []).flatMap((key) =>
      key.type === "kana" ? key.kana : [],
    ),
    content: hint.content,
  };
}

export function KotobaAteKeyboard({
  kanaMarks,
  changeableKana,
  rowSelection,
  erasable,
  guessesLeft,
  complete,
  interactionDisabled,
  ended,
  cleared,
  onPressKana,
  onChangeForm,
  onErase,
  onSubmit,
  onReplay,
  onStartNewProblem,
  figure,
}: KotobaAteKeyboardProps) {
  const pressTiming = figure?.pressTiming ?? "touch";
  const submitHandlers = useReleaseHandlers(onSubmit);
  const wide = useWideScreen();
  const hint = figure?.hint ?? null;
  const columns =
    figure === undefined
      ? kotobaAteKeyColumns
      : kotobaAteKeyColumns.filter(
          ([top]) => top != null && figure.columns.includes(top),
        );
  const actions = figure?.actions ?? actionKeyNames;

  function renderHint(key: KotobaAteKey): ReactNode {
    return hint !== null &&
      [hint.key, ...(hint.choices ?? [])].some((hinted) =>
        isSameKey(hinted, key),
      )
      ? hint.content
      : null;
  }

  function renderActionKey(name: KotobaAteActionKeyName) {
    const overlay = renderHint({ type: name });
    const idle = figure?.idleActions?.includes(name) ?? false;
    switch (name) {
      case "changeForm":
        return (
          <ChangeFormKey
            key={name}
            changeableKana={changeableKana}
            idle={idle}
            disabled={interactionDisabled}
            onPress={onChangeForm}
            pressTiming={pressTiming}
            overlay={overlay}
          />
        );
      case "erase":
        return (
          <EraseKey
            key={name}
            idle={idle || !erasable}
            disabled={interactionDisabled}
            onPress={onErase}
            pressTiming={pressTiming}
            overlay={overlay}
          />
        );
      case "submit":
        return (
          <ActionKey
            key={name}
            disabled={interactionDisabled}
            state={complete ? "ready" : "waiting"}
            // 回数は、盤面のお知らせが読み上げる。
            accessibleName={KOTOBA_ATE_KEY_LABELS.submit}
            handlers={submitHandlers}
            overlay={overlay}
          >
            <span className="flex w-full items-center justify-evenly whitespace-nowrap text-(length:--key-text)">
              <span className="font-medium">
                {KOTOBA_ATE_KEY_LABELS.submit}
              </span>
              <span
                className={cn(
                  // 面の色と同じ速さで替えて、替わる途中で字が面に沈まないようにする。
                  "font-medium text-[0.8125em] transition-colors",
                  !complete && "text-play-given",
                )}
              >
                {`あと${guessesLeft}回`}
              </span>
            </span>
          </ActionKey>
        );
    }
  }

  return (
    <div
      role="group"
      aria-label="文字のキー"
      {...markClearPart("surroundings")}
      style={
        figure?.size === undefined
          ? undefined
          : ({
              "--key-height": figure.size.keyHeight,
              "--action-height": figure.size.actionHeight,
              "--key-text": figure.size.keyText,
            } as CSSProperties)
      }
      className={cn(
        "grid w-full gap-play-groups [--action-height:3rem] [--key-height:2.5rem] [--key-text:1rem]",
        figure === undefined &&
          "lg:landscape:[--action-height:3.5rem] lg:landscape:[--key-height:3.25rem] lg:landscape:[--key-text:1.5rem] 2xl:landscape:[--action-height:4.5rem] 2xl:landscape:[--key-height:4.5rem] 2xl:landscape:[--key-text:2rem]",
        cleared && clearedSurroundingsClassName,
      )}
    >
      {columns.length === 0 ? null : !wide ? (
        <KanaRowPicker
          {...rowSelection}
          kanaMarks={kanaMarks}
          disabled={interactionDisabled}
          faded={ended}
          pressTiming={pressTiming}
          onPressKana={onPressKana}
          hint={toRowPickerHint(hint)}
        />
      ) : (
        <KanaTable
          columns={columns}
          kanaMarks={kanaMarks}
          disabled={interactionDisabled}
          faded={ended}
          pressTiming={pressTiming}
          onPressKana={onPressKana}
          renderHint={(kana) => renderHint({ type: "kana", kana })}
        />
      )}
      {ended ? (
        <EndedKeys onReplay={onReplay} onStartNewProblem={onStartNewProblem} />
      ) : actions.length === 0 ? null : (
        <div
          className="grid justify-center gap-play-groups"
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

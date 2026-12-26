import type { ReactNode } from "react";
import { playPartStyles } from "@/components/play-part-styles";
import {
  getKotobaAteKanaForms,
  type KotobaAteKana,
} from "@/games/kotoba-ate/puzzle/kana";
import type { KotobaAteMark } from "@/games/kotoba-ate/puzzle/rules";
import { KanaGlyph } from "@/games/kotoba-ate/ui/keyboard/KotobaAteKeyboard/KanaGlyph";
import { KanaKeyButton } from "@/games/kotoba-ate/ui/keyboard/KotobaAteKeyboard/KanaKeyButton";
import { KanaRowTab } from "@/games/kotoba-ate/ui/keyboard/KotobaAteKeyboard/KanaRowPicker/KanaRowTab";
import { kanaKeyDividerClassName } from "@/games/kotoba-ate/ui/keyboard/KotobaAteKeyboard/KanaRowPicker/key-divider";
import {
  findRowHintPlace,
  type RowHintPlace,
} from "@/games/kotoba-ate/ui/keyboard/KotobaAteKeyboard/KanaRowPicker/row-hint-place";
import {
  type KotobaAteRowSelection,
  kotobaAteKeyColumns,
} from "@/games/kotoba-ate/ui/keyboard/key-layout";
import type { KeyPressTiming } from "@/games/kotoba-ate/ui/keyboard/key-press";
import { cn } from "@/lib/utils";

export type KanaRowPickerHint = {
  answer: KotobaAteKana;
  choices: readonly KotobaAteKana[];
  content: ReactNode;
};

type KanaRowPickerProps = KotobaAteRowSelection & {
  kanaMarks: ReadonlyMap<KotobaAteKana, KotobaAteMark>;
  disabled: boolean;
  faded: boolean;
  pressTiming: KeyPressTiming;
  onPressKana: (kana: KotobaAteKana) => void;
  hint: KanaRowPickerHint | null;
};

/** 上の段で「か行」などの行を選び、下の段でその行の文字を選ぶキー。 */
export function KanaRowPicker({
  kanaMarks,
  disabled,
  faded,
  selectedRowIndex,
  onSelectRow,
  pressTiming,
  onPressKana,
  hint,
}: KanaRowPickerProps) {
  const hintPlace =
    hint === null
      ? null
      : findRowHintPlace(hint.answer, hint.choices, selectedRowIndex);

  function renderHint(matches: (place: RowHintPlace) => boolean): ReactNode {
    return hintPlace !== null && matches(hintPlace) ? hint?.content : null;
  }

  return (
    <div
      className={cn(
        "@container relative grid gap-play-pieces",
        faded && "opacity-75",
      )}
    >
      <div
        role="group"
        aria-label="行"
        className="relative grid h-10 grid-cols-10"
      >
        {kotobaAteKeyColumns.map(([top], rowIndex) => (
          <KanaRowTab
            key={top}
            kana={top!}
            faded={faded}
            first={rowIndex === 0}
            selected={rowIndex === selectedRowIndex}
            disabled={disabled}
            onSelect={() => onSelectRow(rowIndex)}
            pressTiming={pressTiming}
            overlay={renderHint(
              (place) => place.type === "row" && place.rowIndex === rowIndex,
            )}
          />
        ))}
        {renderHint(({ type }) => type === "every-row")}
      </div>
      <div className="grid h-15 grid-cols-5">
        {kotobaAteKeyColumns[selectedRowIndex]!.map((kana, position, row) =>
          kana === null ? null : (
            <div
              key={kana}
              className="relative grid"
              style={{ gridColumn: position + 1 }}
            >
              <KanaKeyButton
                kana={kana}
                kanaMarks={kanaMarks}
                disabled={disabled}
                onPress={onPressKana}
                pressTiming={pressTiming}
                className={cn(
                  "flex items-center justify-center gap-[4.5px] @max-[20.5rem]:gap-0.5",
                  // 使い切った後は、押せない物として面を消し、調べた結果の字だけを残す。
                  !faded && playPartStyles.touch,
                  !disabled && [
                    playPartStyles.touchHover,
                    "active:bg-play-related",
                  ],
                  position > 0 &&
                    row[position - 1] !== null &&
                    kanaKeyDividerClassName,
                  // 小さい文字は元の文字より軽く見えるので、組を少し右へ寄せて左右の余白をそろえて見せる。
                  getKotobaAteKanaForms(kana).length > 1 &&
                    "pl-[4.5px] @max-[20.5rem]:pl-0",
                )}
              >
                {/* 幅の狭い端末では、塗った色がキーの縁に着かないよう縮める。 */}
                <KanaGlyph
                  kana={kana}
                  mark={kanaMarks.get(kana)}
                  className="size-8 @max-[18rem]:size-6.5 @max-[20.5rem]:size-7.5 text-[1.5625rem] @max-[18rem]:text-[1.25rem] @max-[20.5rem]:text-[1.4375rem]"
                />
                {getKotobaAteKanaForms(kana).length > 1 ? (
                  <span className="grid gap-1">
                    {getKotobaAteKanaForms(kana)
                      .slice(1)
                      .map((form) => (
                        <KanaGlyph
                          key={form}
                          kana={form}
                          mark={kanaMarks.get(form)}
                          className="size-5.25 text-[0.96875rem]"
                        />
                      ))}
                  </span>
                ) : null}
              </KanaKeyButton>
              {hintPlace?.type === "kana" && hintPlace.position === position ? (
                <span
                  className="pointer-events-none absolute inset-y-0 left-0"
                  style={{ width: `${hintPlace.span * 100}%` }}
                >
                  {hint?.content}
                </span>
              ) : null}
            </div>
          ),
        )}
      </div>
    </div>
  );
}

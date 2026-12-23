import type { ReactNode } from "react";
import {
  getKotobaAteKanaForms,
  type KotobaAteKana,
} from "@/games/kotoba-ate/puzzle/kana";
import type { KotobaAteMark } from "@/games/kotoba-ate/puzzle/rules";
import { KanaGlyph } from "@/games/kotoba-ate/ui/keyboard/KotobaAteKeyboard/KanaGlyph";
import { KanaKeyButton } from "@/games/kotoba-ate/ui/keyboard/KotobaAteKeyboard/KanaKeyButton";
import { KanaRowTab } from "@/games/kotoba-ate/ui/keyboard/KotobaAteKeyboard/KanaRowPicker/KanaRowTab";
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

const KANA_GAP = "0.375rem";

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
    <div className={cn("@container grid gap-2", faded && "opacity-60")}>
      <div
        role="group"
        aria-label="行"
        className="relative grid grid-cols-10 gap-0.5 rounded-[6px] bg-[#d3d0c5] p-[3px]"
      >
        {kotobaAteKeyColumns.map(([top], rowIndex) => (
          <KanaRowTab
            key={top}
            kana={top!}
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
      <div
        data-ka-row
        className="grid h-13.5 grid-cols-5"
        style={{ columnGap: KANA_GAP }}
      >
        {kotobaAteKeyColumns[selectedRowIndex]!.map((kana, position) =>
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
                ground="light"
                className="flex items-center justify-center gap-1 @max-[20.5rem]:gap-0.5 rounded-[6px] bg-[#fbfaf6] shadow-[0_1px_0_#a9a69c] active:brightness-90"
              >
                {/* 幅の狭い端末では、塗った色がキーの縁に着かないよう縮める。 */}
                <KanaGlyph
                  kana={kana}
                  mark={kanaMarks.get(kana)}
                  ground="light"
                  className="size-8.5 @max-[20.5rem]:size-7.5 font-bold text-[1.4375rem]"
                />
                {getKotobaAteKanaForms(kana).length > 1 ? (
                  <span className="grid gap-0.5">
                    {getKotobaAteKanaForms(kana)
                      .slice(1)
                      .map((form) => (
                        <KanaGlyph
                          key={form}
                          kana={form}
                          mark={kanaMarks.get(form)}
                          ground="light"
                          className={cn(
                            "size-4.5 font-semibold text-[0.8125rem]",
                            !kanaMarks.has(form) && "text-[#62666d]",
                          )}
                        />
                      ))}
                  </span>
                ) : null}
              </KanaKeyButton>
              {hintPlace?.type === "kana" && hintPlace.position === position ? (
                <span
                  className="pointer-events-none absolute inset-y-0 left-0 rounded-[6px]"
                  style={{
                    width: `calc(${hintPlace.span} * 100% + ${hintPlace.span - 1} * ${KANA_GAP})`,
                  }}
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

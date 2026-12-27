import type { ReactNode } from "react";
import { playPartStyles } from "@/components/play-part-styles";
import {
  getKotobaAteKanaForms,
  type KotobaAteKana,
} from "@/games/kotoba-ate/puzzle/kana";
import type { KotobaAteMark } from "@/games/kotoba-ate/puzzle/rules";
import { KanaGlyph } from "@/games/kotoba-ate/ui/keyboard/KotobaAteKeyboard/KanaGlyph";
import { KanaKeyButton } from "@/games/kotoba-ate/ui/keyboard/KotobaAteKeyboard/KanaKeyButton";
import { kotobaAteKeyColumns } from "@/games/kotoba-ate/ui/keyboard/key-layout";
import type { KeyPressTiming } from "@/games/kotoba-ate/ui/keyboard/key-press";
import { cn } from "@/lib/utils";

type KanaTableProps = {
  columns: typeof kotobaAteKeyColumns;
  kanaMarks: ReadonlyMap<KotobaAteKana, KotobaAteMark>;
  disabled: boolean;
  faded: boolean;
  pressTiming: KeyPressTiming;
  onPressKana: (kana: KotobaAteKana) => void;
  renderHint: (kana: KotobaAteKana) => ReactNode;
};

// 一部の列だけを出すときも、1つずつの幅を全部並べたときと同じにする。
const columnWidth = `calc((100% - ${kotobaAteKeyColumns.length - 1} * var(--spacing-play-pieces)) / ${kotobaAteKeyColumns.length})`;

/** 五十音を箱に入れずに並べたキー。使った文字の一覧を兼ねる。 */
export function KanaTable({
  columns,
  kanaMarks,
  disabled,
  faded,
  pressTiming,
  onPressKana,
  renderHint,
}: KanaTableProps) {
  return (
    <div
      className={cn(
        "grid justify-center gap-play-pieces",
        faded && "opacity-75",
      )}
      style={{
        gridTemplateColumns: `repeat(${columns.length}, ${columnWidth})`,
      }}
    >
      {columns.map((column) => (
        <div
          key={column[0]}
          className="grid grid-rows-[repeat(5,var(--key-height))] gap-y-play-pieces"
        >
          {column.map((kana, row) =>
            kana === null ? null : (
              <div
                key={kana}
                className="relative grid"
                style={{ gridRow: row + 1 }}
              >
                <KanaKeyButton
                  kana={kana}
                  kanaMarks={kanaMarks}
                  disabled={disabled}
                  onPress={onPressKana}
                  pressTiming={pressTiming}
                  className={cn(
                    "grid place-items-center text-(length:--key-text)",
                    playPartStyles.touch,
                    playPartStyles.touchHover,
                  )}
                >
                  <KanaGlyph
                    kana={kana}
                    mark={kanaMarks.get(kana)}
                    className="h-[1.35em] w-[1.6em]"
                  />
                  {/* 下の段の文字と間違えないよう、元の文字にすぐ続けて、キーの下へはみ出させる。 */}
                  <span className="absolute top-[calc(50%+0.675em)] flex h-[0.75em] gap-px">
                    {getKotobaAteKanaForms(kana)
                      .slice(1)
                      .filter((form) => kanaMarks.has(form))
                      .map((form) => (
                        <KanaGlyph
                          key={form}
                          kana={form}
                          mark={kanaMarks.get(form)}
                          className="h-full w-[1.25em] text-[0.6em]"
                        />
                      ))}
                  </span>
                </KanaKeyButton>
                {renderHint(kana)}
              </div>
            ),
          )}
        </div>
      ))}
    </div>
  );
}

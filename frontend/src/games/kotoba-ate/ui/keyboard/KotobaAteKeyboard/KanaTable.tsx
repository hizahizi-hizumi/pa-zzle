import type { ReactNode } from "react";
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
const columnWidth = `calc((100% - ${kotobaAteKeyColumns.length - 1} * 2px) / ${kotobaAteKeyColumns.length})`;

/** 黒い表示板の上に、五十音を箱に入れずに並べたキー。使った文字の一覧を兼ねる。 */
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
      className={cn("grid justify-center gap-0.5", faded && "opacity-75")}
      style={{
        gridTemplateColumns: `repeat(${columns.length}, ${columnWidth})`,
      }}
    >
      {columns.map((column) => (
        <div
          key={column[0]}
          className="grid grid-rows-[repeat(5,var(--key-height))] gap-y-1.5"
        >
          {column.map((kana, row) =>
            kana === null ? null : (
              <div
                key={kana}
                className="relative grid rounded-[4px]"
                style={{ gridRow: row + 1 }}
              >
                <KanaKeyButton
                  kana={kana}
                  kanaMarks={kanaMarks}
                  disabled={disabled}
                  onPress={onPressKana}
                  pressTiming={pressTiming}
                  ground="dark"
                  // 小さい文字は、下の段の文字と間違えないよう元の文字に寄せ、色が付いても元の文字が動かないよう場所を空けておく。
                  className="grid grid-rows-[1.35em_0.75em] content-center justify-items-center rounded-[4px] text-(length:--key-text) enabled:hover:bg-white/10 enabled:active:bg-white/20"
                >
                  <KanaGlyph
                    kana={kana}
                    mark={kanaMarks.get(kana)}
                    ground="dark"
                    className="h-full w-[1.6em] font-semibold"
                  />
                  <span className="flex h-full gap-px">
                    {getKotobaAteKanaForms(kana)
                      .slice(1)
                      .filter((form) => kanaMarks.has(form))
                      .map((form) => (
                        <KanaGlyph
                          key={form}
                          kana={form}
                          mark={kanaMarks.get(form)}
                          ground="dark"
                          className="h-full w-[1.25em] text-[0.6em] font-semibold"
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

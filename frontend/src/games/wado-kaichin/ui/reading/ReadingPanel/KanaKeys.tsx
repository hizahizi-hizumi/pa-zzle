import { useState } from "react";
import {
  findKanaRowIndex,
  type KanaRowSelection,
  kanaKeyColumns,
} from "@/components/kana-key-layout";
import type { KeyPressTiming } from "@/components/key-press";
import { useWideScreen } from "@/components/wide-screen";
import type { Kana } from "@/games/kana";
import { isWadoKaichinReadingKana } from "@/games/wado-kaichin/puzzle/reading-draft";
import { KanaKey } from "@/games/wado-kaichin/ui/reading/ReadingPanel/KanaKeys/KanaKey";
import type { ReadingCue } from "@/games/wado-kaichin/ui/reading/reading-cue";
import { cn } from "@/lib/utils";

type KanaKeysProps = {
  disabled: boolean;
  ended: boolean;
  /** 背の低い置き場所に収めるか。 */
  short: boolean;
  cue: ReadingCue | null;
  pressTiming: KeyPressTiming;
  rowSelection?: KanaRowSelection;
  onPress: (kana: Kana) => void;
};

const readingKeyColumns = kanaKeyColumns.map((column) =>
  column.map((kana) =>
    kana !== null && isWadoKaichinReadingKana(kana) ? kana : null,
  ),
);

function isKey(kana: Kana | null | undefined): boolean {
  return kana !== null && kana !== undefined;
}

/** 狭い画面では、行を選んでからその行の字を選ぶ2段にする。広い画面では、五十音を全部並べる。 */
export function KanaKeys({
  disabled,
  ended,
  short,
  cue,
  pressTiming,
  rowSelection,
  onPress,
}: KanaKeysProps) {
  const wide = useWideScreen();
  const [ownRowIndex, setOwnRowIndex] = useState(0);
  const { selectedRowIndex, onSelectRow } = rowSelection ?? {
    selectedRowIndex: ownRowIndex,
    onSelectRow: setOwnRowIndex,
  };
  const cuedKana = cue?.target.type === "kana" ? cue.target.kana : null;
  const cuedRowIndex = cuedKana === null ? null : findKanaRowIndex(cuedKana);

  if (wide) {
    return (
      <div role="group" aria-label="文字のキー" className="grid grid-cols-10">
        {readingKeyColumns.map((column, columnIndex) => (
          <div key={column[0]} className="grid grid-rows-[repeat(5,2.5rem)]">
            {column.map((kana, row) =>
              kana === null ? null : (
                <KanaKey
                  key={kana}
                  name={kana}
                  kana={kana}
                  divided={{
                    left: isKey(readingKeyColumns[columnIndex - 1]?.[row]),
                    top: isKey(column[row - 1]),
                  }}
                  place={{ row: row + 1 }}
                  disabled={disabled}
                  pressTiming={pressTiming}
                  ended={ended}
                  cue={kana === cuedKana ? cue?.content : null}
                  onPress={() => onPress(kana)}
                />
              ),
            )}
          </div>
        ))}
      </div>
    );
  }
  return (
    <div
      role="group"
      aria-label="文字のキー"
      className={cn(
        "grid gap-play-pieces",
        short ? "grid-rows-[2.5rem_2.75rem]" : "grid-rows-[2.5rem_3.75rem]",
      )}
    >
      <div role="group" aria-label="行" className="grid grid-cols-10">
        {readingKeyColumns.map(([top], rowIndex) => (
          <KanaKey
            key={top}
            name={`${top}行`}
            kana={top!}
            divided={{ left: rowIndex > 0 }}
            selected={rowIndex === selectedRowIndex}
            disabled={disabled}
            pressTiming={pressTiming}
            ended={ended}
            cue={
              cuedRowIndex === rowIndex && cuedRowIndex !== selectedRowIndex
                ? cue?.content
                : null
            }
            onPress={() => onSelectRow(rowIndex)}
          />
        ))}
      </div>
      <div className="grid grid-cols-5">
        {readingKeyColumns[selectedRowIndex]!.map((kana, position, row) =>
          kana === null ? null : (
            <KanaKey
              key={kana}
              name={kana}
              kana={kana}
              large
              divided={{ left: isKey(row[position - 1]) }}
              place={{ column: position + 1 }}
              disabled={disabled}
              pressTiming={pressTiming}
              ended={ended}
              cue={kana === cuedKana ? cue?.content : null}
              onPress={() => onPress(kana)}
            />
          ),
        )}
      </div>
    </div>
  );
}

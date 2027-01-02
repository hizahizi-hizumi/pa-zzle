import { useState } from "react";
import { findKanaRowIndex, kanaKeyColumns } from "@/components/kana-key-layout";
import { useWideScreen } from "@/components/wide-screen";
import type { Kana } from "@/games/kana";
import { KanaKey } from "@/games/wado-kaichin/ui/reading/ReadingPanel/KanaKeys/KanaKey";
import type { ReadingCue } from "@/games/wado-kaichin/ui/reading/reading-cue";
import { cn } from "@/lib/utils";

type KanaKeysProps = {
  disabled: boolean;
  ended: boolean;
  compact: boolean;
  cue: ReadingCue | null;
  onPress: (kana: Kana) => void;
};

/** 狭い画面では、行を選んでからその行の字を選ぶ2段にする。広い画面では、五十音を全部並べる。 */
export function KanaKeys({
  disabled,
  ended,
  compact,
  cue,
  onPress,
}: KanaKeysProps) {
  const wide = useWideScreen();
  const [selectedRowIndex, setSelectedRowIndex] = useState(0);
  const cuedKana = cue?.target.type === "kana" ? cue.target.kana : null;
  const cuedRowIndex = cuedKana === null ? null : findKanaRowIndex(cuedKana);

  if (wide) {
    return (
      <div
        role="group"
        aria-label="文字のキー"
        className="grid grid-cols-10 gap-x-play-pieces"
      >
        {kanaKeyColumns.map((column) => (
          <div key={column[0]} className="grid grid-rows-5 gap-play-pieces">
            {column.map((kana, row) =>
              kana === null ? null : (
                <KanaKey
                  key={kana}
                  name={kana}
                  kana={kana}
                  place={{ row: row + 1 }}
                  disabled={disabled}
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
        compact ? "grid-rows-[2.5rem_2.75rem]" : "grid-rows-[2.5rem_3.75rem]",
      )}
    >
      <div role="group" aria-label="行" className="grid grid-cols-10">
        {kanaKeyColumns.map(([top], rowIndex) => (
          <KanaKey
            key={top}
            name={`${top}行`}
            kana={top!}
            joined
            divided={rowIndex > 0}
            selected={rowIndex === selectedRowIndex}
            disabled={disabled}
            ended={ended}
            cue={
              cuedRowIndex === rowIndex && cuedRowIndex !== selectedRowIndex
                ? cue?.content
                : null
            }
            onPress={() => setSelectedRowIndex(rowIndex)}
          />
        ))}
      </div>
      <div className="grid grid-cols-5">
        {kanaKeyColumns[selectedRowIndex]!.map((kana, position, row) =>
          kana === null ? null : (
            <KanaKey
              key={kana}
              name={kana}
              kana={kana}
              joined
              divided={position > 0 && row[position - 1] !== null}
              place={{ column: position + 1 }}
              disabled={disabled}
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

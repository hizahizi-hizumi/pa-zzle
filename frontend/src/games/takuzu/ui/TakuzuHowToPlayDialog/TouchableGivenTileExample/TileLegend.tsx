import { ScreenDigit } from "@/games/takuzu/ui/TakuzuHowToPlayDialog/ScreenDigit";

const legendItems = [
  { given: true, label: "最初から" },
  { given: false, label: "入れた" },
] as const;

/** 最初からある数字と入れた数字の色の凡例。例の図と同じ色の 0 を頭に置く。 */
export function TileLegend() {
  return (
    <span className="flex items-center gap-4">
      {legendItems.map(({ given, label }) => (
        <span key={label} className="flex items-center gap-1">
          <span className="size-4">
            <ScreenDigit tile="a" given={given} />
          </span>
          {label}
        </span>
      ))}
    </span>
  );
}

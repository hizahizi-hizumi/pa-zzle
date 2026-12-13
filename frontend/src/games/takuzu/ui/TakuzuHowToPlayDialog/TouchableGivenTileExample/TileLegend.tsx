import { ScreenDigit } from "@/games/takuzu/ui/TakuzuHowToPlayDialog/ScreenDigit";

const legendItems = [
  { given: true, label: "最初から" },
  { given: false, label: "入れた" },
] as const;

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

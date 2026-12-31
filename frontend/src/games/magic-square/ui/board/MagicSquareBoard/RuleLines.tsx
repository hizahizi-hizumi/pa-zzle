import { playPartStyles } from "@/components/play-part-styles";
import { cn } from "@/lib/utils";

type RuleLinesProps = {
  rowCount: number;
  columnCount: number;
};

function listInnerBoundaries(count: number): number[] {
  return Array.from({ length: count - 1 }, (_, index) => index + 1);
}

/** 1つの SVG にまとめて引くと、マスの幅に端数があるとき、画素にそろえて塗られるマスの面と線がずれる。 */
export function RuleLines({ rowCount, columnCount }: RuleLinesProps) {
  return (
    <span
      aria-hidden="true"
      data-clear="vanish"
      className="pointer-events-none absolute inset-0 group-data-cleared/clear:opacity-0"
    >
      {listInnerBoundaries(columnCount).map((column) => (
        <span
          key={`column-${column}`}
          className={cn(
            "absolute inset-y-0 border-l-(length:--border-width-play-rule)",
            playPartStyles.rule,
          )}
          style={{ left: `${(100 * column) / columnCount}%` }}
        />
      ))}
      {listInnerBoundaries(rowCount).map((row) => (
        <span
          key={`row-${row}`}
          className={cn(
            "absolute inset-x-0 border-t-(length:--border-width-play-rule)",
            playPartStyles.rule,
          )}
          style={{ top: `${(100 * row) / rowCount}%` }}
        />
      ))}
    </span>
  );
}

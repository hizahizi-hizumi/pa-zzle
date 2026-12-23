import {
  getSuitColor,
  type Suit,
  SuitPip,
} from "@/games/make-24/ui/worlds/world-f/SuitPip";
import {
  restingShadow,
  tableColors,
} from "@/games/make-24/ui/worlds/world-f/table-colors";
import { cn } from "@/lib/utils";

type CornerIndexProps = { number: number; suit: Suit; unit: number };

function CornerIndex({ number, suit, unit }: CornerIndexProps) {
  return (
    <span
      className="flex flex-col items-center leading-none"
      style={{
        width: `${8.4 * unit}cqw`,
        fontSize: `${6.6 * unit}cqw`,
        color: getSuitColor(suit),
      }}
    >
      <span className="tracking-[-0.04em]">{number}</span>
      <SuitPip
        suit={suit}
        style={{ width: `${5.6 * unit}cqw`, marginTop: `${0.7 * unit}cqw` }}
      />
    </span>
  );
}

type PrintedCardProps = {
  number: number;
  suit: Suit;
  /** 札の幅（cqw）。中の長さは、この幅に合わせて伸び縮みする。 */
  width: number;
  shadow?: string;
  className?: string;
};

/** 刷られた1〜13の札。親いっぱいに広がる。 */
export function PrintedCard({
  number,
  suit,
  width,
  shadow = restingShadow,
  className,
}: PrintedCardProps) {
  const unit = width / 48.5;
  return (
    <span
      className={cn(
        "absolute inset-0 flex items-center justify-center font-bold leading-none",
        className,
      )}
      style={{
        backgroundColor: tableColors.paper,
        borderRadius: `${3 * unit}cqw`,
        boxShadow: `inset 0 0 0 0.25cqw ${tableColors.paperEdge}, ${shadow}`,
        color: tableColors.print,
      }}
    >
      <span
        className="absolute"
        style={{ left: `${1.8 * unit}cqw`, top: `${2 * unit}cqw` }}
      >
        <CornerIndex number={number} suit={suit} unit={unit} />
      </span>
      <span
        className="absolute rotate-180"
        style={{ right: `${1.8 * unit}cqw`, bottom: `${2 * unit}cqw` }}
      >
        <CornerIndex number={number} suit={suit} unit={unit} />
      </span>
      <span
        className="tabular-nums tracking-[-0.03em]"
        style={{ fontSize: `${19 * unit}cqw` }}
      >
        {number}
      </span>
    </span>
  );
}
